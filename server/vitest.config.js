import { defineConfig } from "vitest/config";

// Pick up TEST_DATABASE_URL from the repo-root .env when present.
try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // no .env file; rely on the environment
}

export default defineConfig({
  test: {
    environment: "node",
    globalSetup: ["./test/globalSetup.js"],
    // All test files share one database, so run them one at a time.
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
