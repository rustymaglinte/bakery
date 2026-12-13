import { withTransaction } from "../db/transaction.js";
import { findStalePendingOrders, lockOrder, updateOrder } from "../repos/orders.js";

// Safety net for missed webhooks: checks orders still awaiting payment after
// their checkout should have finished, and settles them with Stripe's answer.
export function createPaymentReconciler({ pool, payments, orders, log = console }) {
  async function cancelIfStillPending(orderId, reason) {
    await withTransaction(pool, async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (order?.status === "pending_payment") {
        await updateOrder(tx, orderId, { status: "cancelled", cancelReason: reason });
      }
    });
  }

  async function runOnce() {
    // Checkouts expire after 35 minutes; give Stripe's own event a little time first.
    const stale = await findStalePendingOrders(pool, 40);
    for (const order of stale) {
      try {
        if (!order.stripe_session_id) {
          await cancelIfStillPending(order.id, "checkout_failed");
          continue;
        }
        const session = await payments.retrieveSession(order.stripe_session_id);
        if (session.paymentStatus === "paid") {
          await orders.confirmOnlinePayment(session.id, session.paymentIntentId);
        } else {
          if (session.status === "open") await payments.expireSession(session.id);
          await cancelIfStillPending(order.id, "payment_not_completed");
        }
      } catch (err) {
        log.error(`[payments] Reconciling order ${order.id} failed: ${err.message}`);
      }
    }
    return stale.length;
  }

  let timer = null;
  return {
    runOnce,
    start(intervalMs = 5 * 60 * 1000) {
      timer = setInterval(() => runOnce().catch((err) => log.error(err)), intervalMs);
      timer.unref();
    },
    stop() {
      clearInterval(timer);
    },
  };
}
