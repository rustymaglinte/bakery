// Prepares a database for use. Safe to run repeatedly:
//   1. runs pending migrations
//   2. inserts or updates the product categories
//   3. inserts the starter inventory and photos (only if there are no products yet)
//   4. creates or updates the single admin account from ADMIN_EMAIL/ADMIN_PASSWORD
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPool } from "../src/db/pool.js";
import { migrate } from "../src/db/migrate.js";
import { insertImage } from "../src/repos/images.js";
import { hashPassword, MIN_PASSWORD_LENGTH } from "../src/lib/passwords.js";
import { seedCategories, seedProducts } from "./data.js";

const seedImagesDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "images");

export async function seed({ databaseUrl, adminEmail, adminPassword, log = console.log }) {
  await migrate(databaseUrl, { log: () => {} });
  const pool = createPool(databaseUrl);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    for (const c of seedCategories) {
      await client.query(
        `INSERT INTO categories (key, label, heading, sort_order, default_max_per_order, requires_prepayment)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (key) DO UPDATE
           SET label = EXCLUDED.label, heading = EXCLUDED.heading, sort_order = EXCLUDED.sort_order,
               default_max_per_order = EXCLUDED.default_max_per_order,
               requires_prepayment = EXCLUDED.requires_prepayment`,
        [c.key, c.label, c.heading, c.sortOrder, c.defaultMaxPerOrder, c.requiresPrepayment],
      );
    }
    log(`Categories: ${seedCategories.length} ensured`);

    const { rows } = await client.query("SELECT count(*)::int AS n FROM products");
    if (rows[0].n === 0) {
      for (const p of seedProducts) {
        const data = await fs.readFile(path.join(seedImagesDir, p.image));
        const imageId = await insertImage(client, { data, contentType: "image/webp" });
        await client.query(
          `INSERT INTO products (category_id, name, description, price_cents, image_id, max_per_order)
           VALUES ((SELECT id FROM categories WHERE key = $1), $2, $3, $4, $5, $6)`,
          [p.category, p.name, p.description, p.priceCents, imageId, p.maxPerOrder ?? null],
        );
      }
      log(`Products: inserted ${seedProducts.length} starter products`);
    } else {
      log(`Products: ${rows[0].n} already present, starter inventory skipped`);
    }

    if (adminEmail || adminPassword) {
      if (!adminEmail || !adminPassword) {
        throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD to create the admin account");
      }
      if (adminPassword.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
      }
      const hash = await hashPassword(adminPassword);
      // Single-admin setup: any other admin account is replaced.
      await client.query("DELETE FROM admins WHERE lower(email) <> lower($1)", [adminEmail]);
      await client.query(
        `INSERT INTO admins (email, password_hash) VALUES ($1, $2)
         ON CONFLICT ((lower(email))) DO UPDATE SET email = EXCLUDED.email, password_hash = EXCLUDED.password_hash`,
        [adminEmail, hash],
      );
      // Credentials changed: sign out every existing session.
      await client.query("DELETE FROM session");
      log(`Admin: ${adminEmail} ready (existing sessions signed out)`);
    } else {
      log("Admin: ADMIN_EMAIL/ADMIN_PASSWORD not set, admin account unchanged");
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!DATABASE_URL) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  seed({
    databaseUrl: DATABASE_URL,
    adminEmail: ADMIN_EMAIL,
    adminPassword: ADMIN_PASSWORD,
  })
    .then(() => console.log("Seed complete"))
    .catch((err) => {
      console.error(`Seed failed: ${err.message}`);
      process.exit(1);
    });
}
