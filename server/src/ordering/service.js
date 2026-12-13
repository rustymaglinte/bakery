import { withTransaction } from "../db/transaction.js";
import { enqueueEmail } from "../email/outbox.js";
import {
  newOrderAlertEmail,
  orderCancelledEmail,
  orderConfirmedEmail,
  orderReadyEmail,
} from "../email/templates.js";
import { HttpError } from "../lib/httpError.js";
import {
  findOrderById,
  findOrderByStripeSession,
  getOrderItems,
  lockOrder,
  swapCheckoutSession,
  updateOrder,
} from "../repos/orders.js";
import { isBeforeCutoff } from "./schedule.js";

// Operations that change an order after it is placed.
//
// Stripe is never called inside a database transaction: a slow Stripe would
// otherwise hold row locks and pool connections. Instead, Stripe calls happen
// first (or after commit) and the transaction re-checks that the order hasn't
// changed. Money owed back is recorded as "cancelled + paid" and refunded by
// settleRefund, which the payment reconciler retries until it succeeds.
export function createOrderService({ pool, payments, config, tokens, clock, log = console }) {
  const managePath = (order) => `/orders/${tokens.tokenFor(order.token_nonce)}`;
  const manageUrl = (order) => `${config.publicUrl}${managePath(order)}`;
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

  // ---------------------------------------------------------------------------
  // Checkout

  // Returns a Stripe Checkout URL for a pending order. Reuses an open session;
  // only starts a new one when there is none or it has expired, so a payment
  // in progress on an older session can never be orphaned.
  async function checkoutUrlFor(order, attempt = 0) {
    if (!payments) throw new HttpError(409, "Online payment isn't available right now");
    if (order.status !== "pending_payment") throw new HttpError(409, "This order doesn't need payment");

    if (order.stripe_session_id) {
      const current = await payments.retrieveSession(order.stripe_session_id);
      if (current.status === "open") return current.url;
      if (current.status === "complete") {
        if (current.paymentStatus === "paid") {
          await recordOnlinePayment(current);
          throw new HttpError(409, "This order is already paid");
        }
        throw new HttpError(409, "Your payment is still being processed");
      }
      // expired: fall through and start a new one
    }

    const token = tokens.tokenFor(order.token_nonce);
    const session = await payments.createCheckoutSession({
      order,
      items: await getOrderItems(pool, order.id),
      successUrl: `${config.publicUrl}/orders/${token}?checkout=success`,
      cancelUrl: `${config.publicUrl}/orders/${token}?checkout=cancelled`,
    });
    if (await swapCheckoutSession(pool, order.id, order.stripe_session_id, session.id)) {
      return session.url;
    }

    // Another request started a checkout first: discard ours and use theirs.
    await payments.expireSession(session.id);
    const latest = await findOrderById(pool, order.id);
    if (attempt >= 2 || !latest) throw new HttpError(409, "Please try again");
    return checkoutUrlFor(latest, attempt + 1);
  }

  // ---------------------------------------------------------------------------
  // Payment events (webhooks, reconciliation, checkout resume)

  // `session` is a normalized Stripe Checkout session. Idempotent: Stripe may
  // deliver the same event several times.
  async function recordOnlinePayment(session) {
    if (session.paymentStatus !== "paid") return null;

    const outcome = await withTransaction(pool, async (tx) => {
      let order = await findOrderByStripeSession(tx, session.id, { lock: true });
      // Payment on an older session of the order (e.g. after a resumed checkout)
      if (!order && session.orderId) order = await lockOrder(tx, session.orderId);
      if (!order) return { unknown: true };

      if (order.stripe_payment_intent_id === session.paymentIntentId) return { order };

      if (order.status === "pending_payment") {
        const confirmed = await updateOrder(tx, order.id, {
          status: "confirmed",
          paymentStatus: "paid",
          stripeSessionId: session.id,
          stripePaymentIntentId: session.paymentIntentId,
        });
        await queueConfirmationEmails(tx, confirmed);
        return { order: confirmed };
      }

      if (order.payment_status !== "unpaid") {
        // The order was already paid through another checkout: return this payment.
        return { order, refundExtra: session.paymentIntentId };
      }

      // Paid after the order was cancelled: keep a record, then refund.
      const owed = await updateOrder(tx, order.id, {
        paymentStatus: "paid",
        stripeSessionId: session.id,
        stripePaymentIntentId: session.paymentIntentId,
      });
      return { order: owed, settle: owed.status === "cancelled" };
    });

    if (outcome.unknown) {
      log.error(`[payments] Paid checkout ${session.id} matches no order; refund it in Stripe`);
      return null;
    }
    if (outcome.refundExtra) {
      await payments.refund({
        paymentIntentId: outcome.refundExtra,
        idempotencyKey: `refund-extra-${outcome.refundExtra}`,
      });
    }
    if (outcome.settle) return settleRefund(outcome.order.id);
    return outcome.order;
  }

  // Checkout expired or failed without payment. Only the order's current
  // session counts; an old session expiring after a resume is ignored.
  async function cancelUnpaidCheckout(sessionId) {
    return withTransaction(pool, async (tx) => {
      const order = await findOrderByStripeSession(tx, sessionId, { lock: true });
      if (order?.status !== "pending_payment") return order;
      return updateOrder(tx, order.id, { status: "cancelled", cancelReason: "payment_not_completed" });
    });
  }

  // ---------------------------------------------------------------------------
  // Refunds

  // Refunds a cancelled order that still holds an online payment, then records
  // it and emails the customer. Safe to call repeatedly and concurrently.
  async function settleRefund(orderId) {
    const order = await findOrderById(pool, orderId);
    const owed =
      order?.status === "cancelled" &&
      order.payment_method === "online" &&
      order.payment_status === "paid";
    if (!owed) return order;

    if (!payments) throw new HttpError(503, "Online payments aren't configured; refund in Stripe");
    await payments.refund({
      paymentIntentId: order.stripe_payment_intent_id,
      idempotencyKey: `refund-order-${order.id}`,
    });

    return withTransaction(pool, async (tx) => {
      const current = await lockOrder(tx, orderId);
      if (current.payment_status !== "paid") return current;
      const refunded = await updateOrder(tx, orderId, { paymentStatus: "refunded" });
      await enqueueEmail(tx, orderCancelledEmail(refunded, await getOrderItems(tx, orderId)));
      return refunded;
    });
  }

  // ---------------------------------------------------------------------------
  // Cancelling

  // Cancels an order (customer: before the cutoff; admin: any open order) and
  // refunds online payments.
  async function cancelOrder(orderId, { byAdmin = false } = {}) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const snapshot = await findOrderById(pool, orderId);
      if (!snapshot) throw new HttpError(404, "Order not found");
      const allowed = byAdmin
        ? !["cancelled", "picked_up"].includes(snapshot.status)
        : ["pending_payment", "confirmed"].includes(snapshot.status) &&
          isBeforeCutoff(snapshot.pickup_date, clock());
      if (!allowed) {
        throw new HttpError(
          409,
          byAdmin
            ? "This order can't be cancelled"
            : "This order can no longer be cancelled online. Please call the bakery.",
        );
      }

      // Close an in-flight checkout first. If it was paid moments ago, that
      // payment is refunded below.
      let paidSession = null;
      if (snapshot.status === "pending_payment" && snapshot.stripe_session_id && payments) {
        let session = await payments.retrieveSession(snapshot.stripe_session_id);
        if (session.status === "open") {
          await payments.expireSession(session.id);
          session = await payments.retrieveSession(session.id);
        }
        if (session.paymentStatus === "paid") paidSession = session;
      }

      const result = await withTransaction(pool, async (tx) => {
        const order = await lockOrder(tx, orderId);
        const changed =
          order.status !== snapshot.status ||
          order.payment_status !== snapshot.payment_status ||
          order.stripe_session_id !== snapshot.stripe_session_id;
        if (changed) return { retry: true };

        const owesRefund =
          Boolean(paidSession) ||
          (order.payment_method === "online" && order.payment_status === "paid");
        const cancelled = await updateOrder(tx, order.id, {
          status: "cancelled",
          cancelReason: byAdmin ? "bakery" : "customer",
          ...(paidSession && {
            paymentStatus: "paid",
            stripePaymentIntentId: paidSession.paymentIntentId,
          }),
        });
        // With a refund owed, the email goes out once the refund is done.
        if (!owesRefund && order.status !== "pending_payment") {
          await enqueueEmail(tx, orderCancelledEmail(cancelled, await getOrderItems(tx, order.id)));
        }
        return { cancelled, owesRefund };
      });

      if (result.retry) continue;
      if (!result.owesRefund) return result.cancelled;
      try {
        return await settleRefund(orderId);
      } catch (err) {
        // Recorded as owed; the payment reconciler retries it.
        log.error(`[payments] Refund for order ${orderId} failed, will retry: ${err.message}`);
        return findOrderById(pool, orderId);
      }
    }
    throw new HttpError(409, "The order changed while cancelling. Please try again.");
  }

  // ---------------------------------------------------------------------------
  // Admin workflow

  const STATUS_TRANSITIONS = {
    confirmed: ["ready", "picked_up", "no_show"],
    ready: ["picked_up", "no_show", "confirmed"],
    picked_up: ["ready"],
    no_show: ["confirmed"],
  };

  // confirmed → ready → picked up (or no-show)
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
    managePath,
    manageUrl,
    queueConfirmationEmails,
    checkoutUrlFor,
    recordOnlinePayment,
    cancelUnpaidCheckout,
    settleRefund,
    cancelOrder,
    setStatus,
    markPaidAtPickup,
  };
}
