import { loadConfig } from "./config.js";
import { createPool } from "./db/pool.js";
import { createApp } from "./app.js";
import { createEmailWorker, createMailTransport } from "./email/worker.js";

let config;
try {
  config = loadConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const pool = createPool(config.databaseUrl);
const app = createApp({ config, pool });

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
    await emailWorker.stop();
    await pool.end();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
