// Production entrypoint: apply pending migrations, then start the server.
import { migrate } from "./db/migrate.js";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

try {
  await migrate(process.env.DATABASE_URL, { log: () => {} });
  console.log("Database migrations are up to date");
} catch (err) {
  console.error("Migration failed:", err.message);
  process.exit(1);
}

await import("./index.js");
