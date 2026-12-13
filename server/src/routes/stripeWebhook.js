import express, { Router } from "express";

// Stripe calls this endpoint when a checkout is paid or expires. The raw body
// is required for signature verification, so this router is mounted before
// the JSON body parser. Any error returns 500 so Stripe retries the event.
export function stripeWebhookRouter({ payments, orders }) {
  const router = Router();

  router.post("/", express.raw({ type: "application/json", limit: "1mb" }), async (req, res) => {
    if (!payments) return res.status(404).json({ error: "Not found" });

    let event;
    try {
      event = payments.parseWebhook(req.body, req.get("stripe-signature"));
    } catch {
      return res.status(400).json({ error: "Invalid signature" });
    }

    const session = event.data?.object;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        if (session.payment_status === "paid") {
          await orders.confirmOnlinePayment(session.id, payments.sessionPaymentIntentId(session));
        }
        break;
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed":
        await orders.cancelUnpaidCheckout(session.id);
        break;
      default:
        break; // not subscribed to anything else; acknowledge and ignore
    }
    res.json({ received: true });
  });

  return router;
}
