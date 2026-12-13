// Periodic data-retention cleanup:
//  - Sent emails are deleted after a few days. They contain working "manage
//    your order" links, which shouldn't sit in the database longer than needed.
//  - Emails that permanently failed are kept a while longer for troubleshooting.
//  - Customer details on old orders are anonymized; totals and items stay for
//    sales history.
export function createMaintenance({ pool, retention, log = console }) {
  async function runOnce() {
    const sent = await pool.query(
      `DELETE FROM email_outbox
       WHERE status = 'sent' AND sent_at < now() - make_interval(days => $1)`,
      [retention.sentEmailDays],
    );
    const failed = await pool.query(
      `DELETE FROM email_outbox
       WHERE status = 'failed' AND created_at < now() - make_interval(days => $1)`,
      [retention.failedEmailDays],
    );
    const anonymized = await pool.query(
      `UPDATE orders
       SET customer_name = 'Removed', customer_email = 'removed@invalid',
           customer_phone = '0000000', notes = '', updated_at = now()
       WHERE pickup_date < (now() - make_interval(days => $1))::date
         AND customer_email <> 'removed@invalid'
         AND status IN ('picked_up', 'cancelled', 'no_show')
         AND NOT (payment_method = 'online' AND payment_status = 'paid' AND status = 'cancelled')`,
      [retention.customerDataDays],
    );
    return {
      sentEmailsDeleted: sent.rowCount,
      failedEmailsDeleted: failed.rowCount,
      ordersAnonymized: anonymized.rowCount,
    };
  }

  let timer = null;
  let running = null;
  return {
    runOnce,
    start(intervalMs = 60 * 60 * 1000) {
      const tick = () => {
        if (running) return;
        running = runOnce()
          .then((r) => {
            if (r.sentEmailsDeleted || r.failedEmailsDeleted || r.ordersAnonymized) {
              log.info(`[maintenance] ${JSON.stringify(r)}`);
            }
          })
          .catch((err) => log.error(`[maintenance] ${err.message}`))
          .finally(() => (running = null));
      };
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
