import { withTransaction } from "../db/transaction.js";
import { findRefundsOwed, findStalePendingOrders, lockOrder, updateOrder } from "../repos/orders.js";

// Safety net that runs every few minutes:
//  - settles checkouts whose webhook never arrived (confirm if paid, cancel if abandoned)
//  - retries refunds that failed earlier
export function createPaymentReconciler({ pool, payments, orders, log = console }) {
  // Cancel only if the order still has the same checkout session (it may
  // have been resumed with a new one meanwhile).
  async function cancelIfStillPending(orderId, sessionId, reason) {
    await withTransaction(pool, async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order?.status === "pending_payment" && order.stripe_session_id === sessionId) {
        await updateOrder(tx, orderId, { status: "cancelled", cancelReason: reason });
      }
    });
  }

  async function settleStaleCheckouts() {
    // Checkouts expire after 35 minutes; give Stripe's own event a little time first.
    const stale = await findStalePendingOrders(pool, 40);
    for (const order of stale) {
      try {
        if (!order.stripe_session_id) {
          await cancelIfStillPending(order.id, null, "checkout_failed");
          continue;
        }
        let session = await payments.retrieveSession(order.stripe_session_id);
        if (session.status === "open") {
          await payments.expireSession(session.id);
          session = await payments.retrieveSession(session.id);
        }
        if (session.paymentStatus === "paid") {
          await orders.recordOnlinePayment(session);
        } else if (session.status === "expired") {
          await cancelIfStillPending(order.id, session.id, "payment_not_completed");
        }
        // "complete" but not yet paid: the payment is still processing; leave it.
      } catch (err) {
        log.error(`[payments] Reconciling order ${order.id} failed: ${err.message}`);
      }
    }
    return stale.length;
  }

  async function retryRefunds() {
    const owed = await findRefundsOwed(pool);
    for (const { id } of owed) {
      try {
        await orders.settleRefund(id);
      } catch (err) {
        log.error(`[payments] Refund for order ${id} failed again: ${err.message}`);
      }
    }
    return owed.length;
  }

  async function runOnce() {
    const checked = await settleStaleCheckouts();
    const refunds = await retryRefunds();
    return { checked, refunds };
  }

  let timer = null;
  let running = null;
  return {
    runOnce,
    start(intervalMs = 5 * 60 * 1000) {
      timer = setInterval(() => {
        if (running) return;
        running = runOnce()
          .catch((err) => log.error(`[payments] Reconciler error: ${err.message}`))
          .finally(() => (running = null));
      }, intervalMs);
      timer.unref();
    },
    async stop() {
      clearInterval(timer);
      await running;
    },
  };
}
