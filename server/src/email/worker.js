import nodemailer from "nodemailer";

// Delays before retrying a failed send; after the last one the email is marked failed.
const RETRY_DELAYS_MINUTES = [1, 5, 15, 60, 180, 360, 720];
const BATCH_SIZE = 10;

export function createMailTransport(config, log = console) {
  if (config.smtpUrl) {
    return nodemailer.createTransport(config.smtpUrl, {
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  // Development only (production requires SMTP_URL): print emails to the log.
  return {
    async sendMail(message) {
      log.info(`[email] To: ${message.to} | Subject: ${message.subject}\n${message.text}`);
    },
  };
}

export function createEmailWorker({ pool, transport, from, log = console }) {
  let timer = null;
  let running = null;

  // Sends due emails once. SKIP LOCKED lets several app instances share the
  // outbox without sending anything twice.
  async function runOnce() {
    const client = await pool.connect();
    let sent = 0;
    try {
      await client.query("BEGIN");
      const { rows } = await client.query(
        `SELECT id, to_address, subject, text_body, html_body, attempts
         FROM email_outbox
         WHERE status = 'pending' AND next_attempt_at <= now()
         ORDER BY id
         LIMIT $1
         FOR UPDATE SKIP LOCKED`,
        [BATCH_SIZE],
      );
      for (const email of rows) {
        try {
          await transport.sendMail({
            from,
            to: email.to_address,
            subject: email.subject,
            text: email.text_body,
            html: email.html_body,
          });
          await client.query(
            "UPDATE email_outbox SET status = 'sent', sent_at = now(), attempts = attempts + 1, last_error = NULL WHERE id = $1",
            [email.id],
          );
          sent++;
        } catch (err) {
          const attempts = email.attempts + 1;
          const delay = RETRY_DELAYS_MINUTES[attempts - 1];
          await client.query(
            `UPDATE email_outbox
             SET attempts = $2, last_error = $3,
                 status = CASE WHEN $4::int IS NULL THEN 'failed' ELSE 'pending' END,
                 next_attempt_at = now() + make_interval(mins => COALESCE($4::int, 0))
             WHERE id = $1`,
            [email.id, attempts, String(err.message).slice(0, 500), delay ?? null],
          );
          // No full address in logs: domain only
          const domain = email.to_address.split("@")[1] ?? "?";
          log.error(`[email] Sending #${email.id} (@${domain}) failed (attempt ${attempts}): ${err.message}`);
        }
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      throw err;
    } finally {
      client.release();
    }
    return sent;
  }

  function tick() {
    if (running) return;
    running = runOnce()
      .catch((err) => log.error(`[email] Outbox worker error: ${err.message}`))
      .finally(() => {
        running = null;
      });
  }

  return {
    runOnce,
    start(intervalMs = 5000) {
      timer = setInterval(tick, intervalMs);
      timer.unref();
      tick();
    },
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
