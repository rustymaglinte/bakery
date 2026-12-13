import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const base = {
  DATABASE_URL: "postgres://x@localhost/x",
  SESSION_SECRET: "a-session-secret-that-is-long-enough!",
};

describe("config", () => {
  it("requires SMTP in production so customers always get their emails", () => {
    expect(() => loadConfig({ ...base, NODE_ENV: "production" })).toThrow(/SMTP_URL is required in production/);
    expect(loadConfig({ ...base, NODE_ENV: "production", SMTP_URL: "smtp://mail:587" }).smtpUrl).toBe("smtp://mail:587");
  });

  it("allows logging emails in development", () => {
    expect(loadConfig({ ...base, NODE_ENV: "development" }).smtpUrl).toBeNull();
  });

  it("defaults secure cookies on in production", () => {
    expect(loadConfig({ ...base, NODE_ENV: "production", SMTP_URL: "smtp://m" }).cookieSecure).toBe(true);
  });
});
