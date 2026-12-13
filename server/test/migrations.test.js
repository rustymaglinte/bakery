import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { runner } from "node-pg-migrate";
import sharp from "sharp";
import { createPool } from "../src/db/pool.js";
import { migrationsDir } from "../src/db/migrate.js";

const databaseUrl = process.env.TEST_DATABASE_URL;
const pool = createPool(databaseUrl);
let uploadDir;

const runMigrations = (count) =>
  runner({
    databaseUrl,
    dir: migrationsDir,
    direction: "up",
    count,
    migrationsTable: "pgmigrations",
    log: () => {},
  });

// A database at schema version 001 with one category and the given products.
async function legacyDatabase(products) {
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await runMigrations(1);
  await pool.query(
    "INSERT INTO categories (key, label, heading) VALUES ('cakes', 'Cakes', 'Cakes')",
  );
  for (const [name, file] of products) {
    await pool.query(
      `INSERT INTO products (category_id, name, price_cents, image_file)
       VALUES ((SELECT id FROM categories WHERE key = 'cakes'), $1, 100, $2)`,
      [name, file],
    );
  }
}

beforeEach(async () => {
  uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), "bakery-legacy-uploads-"));
  process.env.UPLOAD_DIR = uploadDir;
});
afterEach(async () => {
  delete process.env.UPLOAD_DIR;
  await fs.rm(uploadDir, { recursive: true, force: true });
});
afterAll(() => pool.end());

describe("002 store images in database", () => {
  it("imports uploaded and starter photos byte-for-byte", async () => {
    const uploaded = await sharp({
      create: { width: 40, height: 30, channels: 3, background: "#123456" },
    })
      .webp()
      .toBuffer();
    await fs.writeFile(path.join(uploadDir, "3f2a-uploaded.webp"), uploaded);
    await legacyDatabase([
      ["Uploaded cake", "3f2a-uploaded.webp"],
      ["Starter cake", "cake3.webp"], // only in server/seed/images
    ]);

    await runMigrations();

    const { rows } = await pool.query(
      `SELECT p.name, i.data, i.content_type FROM products p
       JOIN product_images i ON i.id = p.image_id ORDER BY p.id`,
    );
    expect(rows.map((r) => r.name)).toEqual(["Uploaded cake", "Starter cake"]);
    expect(rows[0].data.equals(uploaded)).toBe(true);
    expect(rows[1].data.equals(await fs.readFile(new URL("../seed/images/cake3.webp", import.meta.url)))).toBe(true);
    expect(rows.every((r) => r.content_type === "image/webp")).toBe(true);

    const columns = await pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'products'",
    );
    expect(columns.rows.map((c) => c.column_name)).not.toContain("image_file");
  });

  it("fails without changing anything when a photo is missing", async () => {
    await legacyDatabase([["Lost cake", "missing.webp"]]);

    await expect(runMigrations()).rejects.toThrow(/missing\.webp not found/);

    const tables = await pool.query(
      "SELECT to_regclass('product_images') AS images, " +
        "(SELECT count(*) FROM pgmigrations)::int AS applied",
    );
    expect(tables.rows[0]).toEqual({ images: null, applied: 1 });
    const product = await pool.query("SELECT image_file FROM products");
    expect(product.rows[0].image_file).toBe("missing.webp");
  });

  it("works on an empty database", async () => {
    await legacyDatabase([]);
    await runMigrations();
    const { rows } = await pool.query("SELECT name FROM pgmigrations ORDER BY id");
    expect(rows.map((r) => r.name)).toContain("002_store-images-in-database");
  });
});
