import { loadConfig } from "./config.js";
import { createPool } from "./db/pool.js";
import { createApp } from "./app.js";
import { createEmailWorker, createMailTransport } from "./email/worker.js";
import { createStripePayments } from "./payments/stripe.js";
import { createPaymentReconciler } from "./ordering/reconcile.js";
import { createMaintenance } from "./maintenance.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);

let payments = null;
if (config.stripeSecretKey && config.stripeWebhookSecret) {
  payments = createStripePayments({
    secretKey: config.stripeSecretKey,
    webhookSecret: config.stripeWebhookSecret,
  });
} else if (config.stripeSecretKey || config.stripeWebhookSecret) {
  console.warn("Set both STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET to enable online payment");
}
if (!payments) console.log("Online payment is disabled: only pay at pickup is offered");
if (!config.turnstileSecretKey && config.env === "production") {
  console.warn("TURNSTILE_SECRET_KEY is not set: the order form has no bot protection");
}

const app = createApp({ config, pool, payments });
const reconciler = payments
  ? createPaymentReconciler({ pool, payments, orders: app.locals.orders })
  : null;
reconciler?.start();
const maintenance = createMaintenance({ pool, retention: config.retention });
maintenance.start();

const emailWorker = createEmailWorker({
  pool,
  transport: createMailTransport(config),
  from: config.emailFrom,
});
emailWorker.start();
if (!config.smtpUrl) console.log("SMTP_URL is not set: emails will be printed to this log");

const server = app.listen(config.port, () => {
  console.log(`Server listening on http://localhost:${config.port} (${config.env})`);
});

function shutdown(signal) {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await reconciler?.stop();
    await maintenance.stop();
    await emailWorker.stop();
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
