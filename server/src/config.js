import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  UPLOAD_DIR: z.string().default(path.join(serverRoot, "uploads")),
  // Path to the built client (client/dist). When set, Express serves the SPA.
  CLIENT_DIST: z.string().optional(),
  // Number of reverse proxies in front of the app (e.g. "1"); needed for
  // correct client IPs (rate limiting) and secure cookies behind a proxy.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Defaults to true in production. Set false only for plain-HTTP local runs.
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(10),
});

export function loadConfig(env = process.env) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `  ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }
  const c = parsed.data;
  return {
    env: c.NODE_ENV,
    port: c.PORT,
    databaseUrl: c.DATABASE_URL,
    sessionSecret: c.SESSION_SECRET,
    uploadDir: path.resolve(c.UPLOAD_DIR),
    clientDist: c.CLIENT_DIST ? path.resolve(c.CLIENT_DIST) : null,
    trustProxy: c.TRUST_PROXY,
    cookieSecure: c.COOKIE_SECURE ? c.COOKIE_SECURE === "true" : c.NODE_ENV === "production",
    loginRateLimit: c.LOGIN_RATE_LIMIT,
  };
}
