import Stripe from "stripe";

// Stripe Checkout keeps card details off our servers entirely. This adapter is
// the only code that talks to Stripe; tests replace it with a fake.
export function createStripePayments({ secretKey, webhookSecret, stripe = new Stripe(secretKey) }) {
  const paymentIntentId = (session) =>
    typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);

  return {
    async createCheckoutSession({ order, items, successUrl, cancelUrl }) {
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer_email: order.customer_email,
        client_reference_id: order.number,
        metadata: { orderId: String(order.id), orderNumber: order.number },
        payment_intent_data: {
          description: `My Bakery order ${order.number}`,
          metadata: { orderId: String(order.id), orderNumber: order.number },
        },
        line_items: items.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency: "usd",
            unit_amount: item.unit_price_cents,
            product_data: { name: item.product_name },
          },
        })),
        success_url: successUrl,
        cancel_url: cancelUrl,
        // Unpaid checkouts expire (Stripe's minimum is 30 minutes).
        expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
      });
      return { id: session.id, url: session.url };
    },

    async retrieveSession(id) {
      const session = await stripe.checkout.sessions.retrieve(id);
      return {
        id: session.id,
        url: session.url,
        status: session.status, // open | complete | expired
        paymentStatus: session.payment_status, // paid | unpaid | no_payment_required
        paymentIntentId: paymentIntentId(session),
      };
    },

    async expireSession(id) {
      try {
        await stripe.checkout.sessions.expire(id);
      } catch (err) {
        // Already expired or completed: nothing to do.
        if (err.type !== "StripeInvalidRequestError") throw err;
      }
    },

    async refund({ paymentIntentId: intent, idempotencyKey }) {
      await stripe.refunds.create({ payment_intent: intent }, { idempotencyKey });
    },

    // Verifies the Stripe-Signature header; throws if the event isn't from Stripe.
    parseWebhook(rawBody, signature) {
      return stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
    },

    sessionPaymentIntentId: paymentIntentId,
  };
}
