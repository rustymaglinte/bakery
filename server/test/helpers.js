import request from "supertest";
import { loadConfig } from "../src/config.js";
import { createApp } from "../src/app.js";
import { createPool } from "../src/db/pool.js";
import { seed } from "../seed/seed.js";

// Test-only fixture credentials, created in the throwaway test database.
export const ADMIN = { email: "admin@test.local", password: "test-only-password-123" };

function testDatabaseUrl() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Start the database with `docker compose up -d db` " +
        "and set TEST_DATABASE_URL in .env (see .env.example).",
    );
  }
  // Guard: the tests wipe the database, so refuse anything that isn't a test DB.
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error(`Refusing to run tests against non-test database: ${url}`);
  }
  return url;
}

// Fresh schema + seed data + app instance for a test file.
// `appOptions` is passed to createApp (payments, turnstile, clock).
export async function setupTestApp({ env = {}, appOptions = {} } = {}) {
  const databaseUrl = testDatabaseUrl();
  const resetPool = createPool(databaseUrl);
  await resetPool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await resetPool.end();

  await seed({
    databaseUrl,
    adminEmail: ADMIN.email,
    adminPassword: ADMIN.password,
    log: () => {},
  });

  const config = loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: databaseUrl,
    SESSION_SECRET: "test-session-secret-that-is-long-enough",
    ORDER_RATE_LIMIT: "1000",
    ...env,
  });
  const pool = createPool(databaseUrl);
  const app = createApp({ config, pool, ...appOptions });

  return {
    app,
    pool,
    config,
    async close() {
      await pool.end();
    },
  };
}

// A supertest agent (keeps cookies) that is already signed in as the admin.
export async function loginAgent(app) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send(ADMIN);
  if (res.status !== 200) throw new Error(`Login failed in test setup: ${res.status}`);
  return agent;
}
