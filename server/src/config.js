import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

export const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),
  // Path to the built client (client/dist). When set, Express serves the SPA.
  CLIENT_DIST: z.string().optional(),
  // Number of reverse proxies in front of the app (e.g. "1"); needed for
  // correct client IPs (rate limiting) and secure cookies behind a proxy.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  // Defaults to true in production. Set false only for plain-HTTP local runs.
  COOKIE_SECURE: z.enum(["true", "false"]).optional(),
  LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  // Public base URL of the site, used in emails and payment redirects
  PUBLIC_URL: z.url().default("http://localhost:3000"),
  // SMTP connection for outgoing email, e.g. smtp://user:pass@smtp.example.com:587.
  // When unset, emails are written to the server log instead of being sent.
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().default("My Bakery <orders@mybakery.local>"),
  // Where new-order alerts go (optional)
  BAKERY_NOTIFY_EMAIL: z.string().optional(),
  // Stripe (online payment). When unset, only "pay at pickup" is offered.
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  // Cloudflare Turnstile bot protection. When unset, the check is skipped.
  TURNSTILE_SITE_KEY: z.string().optional(),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  ORDER_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  // Data retention
  SENT_EMAIL_RETENTION_DAYS: z.coerce.number().int().min(1).default(3),
  FAILED_EMAIL_RETENTION_DAYS: z.coerce.number().int().min(1).default(30),
  CUSTOMER_DATA_RETENTION_DAYS: z.coerce.number().int().min(30).default(365),
}).superRefine((env, ctx) => {
  // Without SMTP, customers would never get their confirmations or order links.
  if (env.NODE_ENV === "production" && !env.SMTP_URL) {
    ctx.addIssue({
      code: "custom",
      path: ["SMTP_URL"],
      message:
        "SMTP_URL is required in production (for local Docker testing use smtp://mailpit:1025 with the dev profile)",
    });
  }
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
    clientDist: c.CLIENT_DIST ? path.resolve(c.CLIENT_DIST) : null,
    trustProxy: c.TRUST_PROXY,
    cookieSecure: c.COOKIE_SECURE ? c.COOKIE_SECURE === "true" : c.NODE_ENV === "production",
    loginRateLimit: c.LOGIN_RATE_LIMIT,
    publicUrl: c.PUBLIC_URL.replace(/\/+$/, ""),
    smtpUrl: c.SMTP_URL || null,
    emailFrom: c.EMAIL_FROM,
    bakeryNotifyEmail: c.BAKERY_NOTIFY_EMAIL || null,
    stripeSecretKey: c.STRIPE_SECRET_KEY || null,
    stripeWebhookSecret: c.STRIPE_WEBHOOK_SECRET || null,
    turnstileSiteKey: c.TURNSTILE_SITE_KEY || null,
    turnstileSecretKey: c.TURNSTILE_SECRET_KEY || null,
    orderRateLimit: c.ORDER_RATE_LIMIT,
    retention: {
      sentEmailDays: c.SENT_EMAIL_RETENTION_DAYS,
      failedEmailDays: c.FAILED_EMAIL_RETENTION_DAYS,
      customerDataDays: c.CUSTOMER_DATA_RETENTION_DAYS,
    },
  };
}
