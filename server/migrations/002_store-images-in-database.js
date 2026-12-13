// Moves product photos from files on disk into PostgreSQL.
//
// Existing photos are read from UPLOAD_DIR (default server/uploads; /app/uploads
// in Docker) and, for starter products, from server/seed/images. The file
// reading happens here in JS; every write is queued with pgm.sql so the whole
// migration (schema change + import) runs in a single transaction.
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = path.dirname(fileURLToPath(import.meta.url));
const sourceDirs = () => [
  path.resolve(process.env.UPLOAD_DIR ?? path.join(migrationsDir, "..", "uploads")),
  path.join(migrationsDir, "..", "seed", "images"),
];

const isWebp = (buf) =>
  buf.length > 12 &&
  buf.toString("ascii", 0, 4) === "RIFF" &&
  buf.toString("ascii", 8, 12) === "WEBP";

async function readLegacyImage(fileName, dirs) {
  const safeName = path.basename(fileName);
  for (const dir of dirs) {
    const data = await fs.readFile(path.join(dir, safeName)).catch(() => null);
    if (data) return data;
  }
  return null;
}

export const up = async (pgm) => {
  const dirs = sourceDirs();
  const products = await pgm.db.select("SELECT id, image_file FROM products ORDER BY id");

  const imports = [];
  const problems = [];
  for (const { id, image_file: fileName } of products) {
    const data = await readLegacyImage(fileName, dirs);
    if (!data) problems.push(`product ${id}: ${fileName} not found`);
    else if (!isWebp(data)) problems.push(`product ${id}: ${fileName} is not a WebP image`);
    else imports.push({ productId: id, imageId: randomUUID(), data });
  }
  if (problems.length > 0) {
    throw new Error(
      `Cannot move product photos into the database:\n  ${problems.join("\n  ")}\n` +
        `Looked in: ${dirs.join(", ")}`,
    );
  }

  pgm.sql(`
    CREATE TABLE product_images (
      id           uuid PRIMARY KEY,
      content_type text NOT NULL CHECK (content_type IN ('image/webp')),
      data         bytea NOT NULL,
      byte_size    integer GENERATED ALWAYS AS (octet_length(data)) STORED,
      created_at   timestamptz NOT NULL DEFAULT now()
    );
    -- WebP is already compressed; skip PostgreSQL's (pointless) compression attempt.
    ALTER TABLE product_images ALTER COLUMN data SET STORAGE EXTERNAL;
    ALTER TABLE products ADD COLUMN image_id uuid;
  `);

  // UUIDs and hex strings contain only [0-9a-f-], so they are safe to inline.
  for (const { productId, imageId, data } of imports) {
    pgm.sql(`
      INSERT INTO product_images (id, content_type, data)
        VALUES ('${imageId}', 'image/webp', decode('${data.toString("hex")}', 'hex'));
      UPDATE products SET image_id = '${imageId}' WHERE id = ${Number(productId)};
    `);
  }

  pgm.sql(`
    ALTER TABLE products
      ALTER COLUMN image_id SET NOT NULL,
      ADD CONSTRAINT products_image_id_key UNIQUE (image_id),
      ADD CONSTRAINT products_image_id_fkey
        FOREIGN KEY (image_id) REFERENCES product_images (id) ON DELETE RESTRICT,
      DROP COLUMN image_file;
  `);
};

// The photo files are not recreated on the way down, so this is one-way.
export const down = false;
