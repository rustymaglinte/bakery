import path from "node:path";
import { runner } from "node-pg-migrate";
import { serverRoot } from "../config.js";

export const migrationsDir = path.join(serverRoot, "migrations");

export async function migrate(databaseUrl, { direction = "up", log = console.log } = {}) {
  return runner({
    databaseUrl,
    dir: migrationsDir,
    direction,
    migrationsTable: "pgmigrations",
    log,
  });
}

// Allow `node src/db/migrate.js [up|down]`
if (import.meta.url === `file://${process.argv[1]}`) {
  const direction = process.argv[2] === "down" ? "down" : "up";
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  migrate(process.env.DATABASE_URL, { direction })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
