import { withTransaction } from "../db/transaction.js";
import { enqueueEmail } from "../email/outbox.js";
import {
  newOrderAlertEmail,
  orderCancelledEmail,
  orderConfirmedEmail,
  orderReadyEmail,
} from "../email/templates.js";
import { HttpError } from "../lib/httpError.js";
import { getOrderItems, lockOrder, findOrderByStripeSession, updateOrder } from "../repos/orders.js";
import { isBeforeCutoff } from "./schedule.js";

// Operations that change an order after it is placed. Each runs in one
// transaction together with the emails it queues.
export function createOrderService({ pool, payments, config, tokens, clock }) {
  const manageUrl = (order) => `${config.publicUrl}/orders/${tokens.tokenFor(order.token_nonce)}`;
  const adminOrdersUrl = `${config.publicUrl}/admin/orders`;

  async function queueConfirmationEmails(tx, order) {
    const items = await getOrderItems(tx, order.id);
    await enqueueEmail(tx, orderConfirmedEmail(order, items, manageUrl(order)));
    if (config.bakeryNotifyEmail) {
      await enqueueEmail(
        tx,
        newOrderAlertEmail(order, items, config.bakeryNotifyEmail, adminOrdersUrl),
      );
    }
  }

  async function refundOnline(order) {
    if (!payments) throw new HttpError(503, "Online payments aren't configured; refund in Stripe");
    await payments.refund({
      paymentIntentId: order.stripe_payment_intent_id,
      idempotencyKey: `refund-order-${order.id}`,
    });
  }

  // Stripe reported a completed checkout (webhook or reconciliation).
  async function confirmOnlinePayment(sessionId, paymentIntentId) {
    return withTransaction(pool, async (tx) => {
      const order = await findOrderByStripeSession(tx, sessionId, { lock: true });
      if (!order) return null;
      if (order.status === "pending_payment") {
        const updated = await updateOrder(tx, order.id, {
          status: "confirmed",
          paymentStatus: "paid",
          stripePaymentIntentId: paymentIntentId,
        });
        await queueConfirmationEmails(tx, updated);
        return updated;
      }
      if (order.status === "cancelled" && order.payment_status === "unpaid") {
        // Paid after the order was cancelled (e.g. two tabs): give the money back.
        const paid = { ...order, stripe_payment_intent_id: paymentIntentId };
        await refundOnline(paid);
        return updateOrder(tx, order.id, {
          paymentStatus: "refunded",
          stripePaymentIntentId: paymentIntentId,
        });
      }
      return order; // already handled (Stripe can deliver events more than once)
    });
  }

  // Checkout expired or abandoned without payment.
  async function cancelUnpaidCheckout(sessionId) {
    return withTransaction(pool, async (tx) => {
      const order = await findOrderByStripeSession(tx, sessionId, { lock: true });
      if (order?.status !== "pending_payment") return order;
      return updateOrder(tx, order.id, { status: "cancelled", cancelReason: "payment_not_completed" });
    });
  }

  // Cancels an order, refunding online payments. `byAdmin` relaxes the cutoff.
  async function cancelOrder(orderId, { byAdmin = false } = {}) {
    return withTransaction(pool, async (tx) => {
      let order = await lockOrder(tx, orderId);
      if (!order) throw new HttpError(404, "Order not found");

      const allowed = byAdmin
        ? !["cancelled", "picked_up"].includes(order.status)
        : ["pending_payment", "confirmed"].includes(order.status) &&
          isBeforeCutoff(order.pickup_date, clock());
      if (!allowed) {
        throw new HttpError(
          409,
          byAdmin
            ? "This order can't be cancelled"
            : "This order can no longer be cancelled online. Please call the bakery.",
        );
      }

      const wasConfirmed = order.status !== "pending_payment";

      // A checkout may have been paid moments ago; settle that before cancelling.
      if (order.status === "pending_payment" && order.stripe_session_id && payments) {
        const session = await payments.retrieveSession(order.stripe_session_id);
        if (session.paymentStatus === "paid") {
          order = await updateOrder(tx, order.id, {
            paymentStatus: "paid",
            stripePaymentIntentId: session.paymentIntentId,
          });
        } else if (session.status === "open") {
          await payments.expireSession(order.stripe_session_id);
        }
      }

      let paymentStatus;
      if (order.payment_method === "online" && order.payment_status === "paid") {
        await refundOnline(order);
        paymentStatus = "refunded";
      }

      const cancelled = await updateOrder(tx, order.id, {
        status: "cancelled",
        paymentStatus,
        cancelReason: byAdmin ? "bakery" : "customer",
      });
      if (wasConfirmed || paymentStatus === "refunded") {
        await enqueueEmail(tx, orderCancelledEmail(cancelled, await getOrderItems(tx, order.id)));
      }
      return cancelled;
    });
  }

  const STATUS_TRANSITIONS = {
    confirmed: ["ready", "picked_up", "no_show"],
    ready: ["picked_up", "no_show", "confirmed"],
    picked_up: ["ready"],
    no_show: ["confirmed"],
  };

  // Admin workflow: confirmed → ready → picked up (or no-show).
  async function setStatus(orderId, status) {
    return withTransaction(pool, async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new HttpError(404, "Order not found");
      if (!STATUS_TRANSITIONS[order.status]?.includes(status)) {
        throw new HttpError(409, `Can't change an order from ${order.status} to ${status}`);
      }
      const updated = await updateOrder(tx, order.id, { status });
      if (status === "ready") await enqueueEmail(tx, orderReadyEmail(updated));
      return updated;
    });
  }

  async function markPaidAtPickup(orderId) {
    return withTransaction(pool, async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new HttpError(404, "Order not found");
      if (order.payment_method !== "pickup" || order.payment_status !== "unpaid") {
        throw new HttpError(409, "Only unpaid pay-at-pickup orders can be marked as paid");
      }
      if (order.status === "cancelled") throw new HttpError(409, "This order is cancelled");
      return updateOrder(tx, order.id, { paymentStatus: "paid" });
    });
  }

  return {
    manageUrl,
    queueConfirmationEmails,
    confirmOnlinePayment,
    cancelUnpaidCheckout,
    cancelOrder,
    setStatus,
    markPaidAtPickup,
  };
}
