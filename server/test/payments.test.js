import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import Stripe from "stripe";
import { setupTestApp } from "./helpers.js";
import { createStripePayments } from "../src/payments/stripe.js";
import { createPaymentReconciler } from "../src/ordering/reconcile.js";

const WEBHOOK_SECRET = "whsec_test_secret";
const realStripe = new Stripe("sk_test_not_used");
const now = new Date("2027-03-10T15:00:00Z");

// In-memory stand-in for the Stripe API. Webhook signatures use the real SDK.
function fakeStripe() {
  const sessions = new Map();
  const refunds = [];
  let count = 0;
  const fake = {
    failCreate: false,
    sessions,
    refunds,
    pay(id) {
      Object.assign(sessions.get(id), { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });
    },
    client: {
      checkout: {
        sessions: {
          create: vi.fn(async (params) => {
            if (fake.failCreate) throw new Error("Stripe is down");
            const id = `cs_test_${++count}`;
            const session = { id, url: `https://checkout.stripe.test/${id}`, status: "open", payment_status: "unpaid", payment_intent: null, params };
            sessions.set(id, session);
            return session;
          }),
          retrieve: vi.fn(async (id) => sessions.get(id)),
          expire: vi.fn(async (id) => {
            const session = sessions.get(id);
            if (session.status !== "open") {
              throw Object.assign(new Error("Session is not open"), { type: "StripeInvalidRequestError" });
            }
            session.status = "expired";
          }),
        },
      },
      refunds: {
        create: vi.fn(async (params, options) => {
          refunds.push({ ...params, ...options });
          return { id: `re_${refunds.length}` };
        }),
      },
      webhooks: realStripe.webhooks,
    },
  };
  return fake;
}

let stripe;
let ctx;
let ids;

beforeAll(async () => {
  stripe = fakeStripe();
  ctx = await setupTestApp({
    appOptions: {
      clock: () => now,
      payments: createStripePayments({ webhookSecret: WEBHOOK_SECRET, stripe: stripe.client }),
    },
  });
  const { rows } = await ctx.pool.query("SELECT id, name FROM products");
  ids = Object.fromEntries(rows.map((r) => [r.name, r.id]));
});
afterAll(() => ctx.close());
beforeEach(async () => {
  stripe.failCreate = false;
  stripe.refunds.length = 0;
  await ctx.pool.query("DELETE FROM orders; DELETE FROM email_outbox;");
});

let n = 0;
const placeOnline = (overrides = {}) =>
  request(ctx.app)
    .post("/api/orders")
    .send({
      items: [{ productId: ids["Chocolate Drip Cake"], quantity: 2 }],
      pickupDate: "2027-03-12",
      pickupHour: 10,
      name: "Sam Online",
      email: `sam${++n}@example.test`,
      phone: `585555${String(1000 + n).slice(-4)}`,
      paymentMethod: "online",
      idempotencyKey: randomUUID(),
      ...overrides,
    });

function webhook(type, session, { secret = WEBHOOK_SECRET } = {}) {
  const payload = JSON.stringify({ id: `evt_${randomUUID()}`, type, data: { object: session } });
  const signature = realStripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(ctx.app)
    .post("/api/stripe/webhook")
    .set("Content-Type", "application/json")
    .set("Stripe-Signature", signature)
    .send(payload);
}

const orderRow = async () => (await ctx.pool.query("SELECT * FROM orders")).rows[0];
const emails = async () =>
  (await ctx.pool.query("SELECT to_address, subject, text_body FROM email_outbox ORDER BY id")).rows;
const sessionIdOf = async () => (await orderRow()).stripe_session_id;
const tokenOf = (res) => res.body.managePath.split("/").pop();

describe("online checkout", () => {
  it("creates a Stripe Checkout session priced from the database", async () => {
    const res = await placeOnline();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: "pending_payment", checkoutUrl: expect.stringMatching(/^https:\/\/checkout\.stripe\.test\//) });

    const session = stripe.sessions.get(await sessionIdOf());
    expect(session.params).toMatchObject({
      mode: "payment",
      customer_email: expect.stringMatching(/@example\.test$/),
      client_reference_id: res.body.number,
      line_items: [
        { quantity: 2, price_data: { currency: "usd", unit_amount: 5500, product_data: { name: "Chocolate Drip Cake" } } },
      ],
    });
    expect(session.params.success_url).toBe(`http://localhost:3000${res.body.managePath}?checkout=success`);
    expect(await emails()).toEqual([]); // nothing until payment succeeds
  });

  it("cancels the order and reports an error if Stripe is unavailable", async () => {
    stripe.failCreate = true;
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    const res = await placeOnline();
    expect(res.status).toBe(502);
    expect(await orderRow()).toMatchObject({ status: "cancelled", cancel_reason: "checkout_failed" });
  });
});

describe("Stripe webhooks", () => {
  it("confirms the order and sends the confirmation once, even if the event repeats", async () => {
    const res = await placeOnline();
    const id = await sessionIdOf();
    stripe.pay(id);

    const event = { id, payment_status: "paid", payment_intent: `pi_${id}` };
    expect((await webhook("checkout.session.completed", event)).status).toBe(200);
    expect((await webhook("checkout.session.completed", event)).status).toBe(200);

    expect(await orderRow()).toMatchObject({ status: "confirmed", payment_status: "paid", stripe_payment_intent_id: `pi_${id}` });
    const sent = await emails();
    expect(sent).toHaveLength(1);
    expect(sent[0].text_body).toContain("Payment: Paid online");
    expect(sent[0].text_body).toContain(res.body.managePath);
  });

  it("rejects events with a bad signature", async () => {
    await placeOnline();
    const id = await sessionIdOf();
    const res = await webhook("checkout.session.completed", { id, payment_status: "paid", payment_intent: "pi_x" }, { secret: "whsec_wrong" });
    expect(res.status).toBe(400);
    expect((await orderRow()).status).toBe("pending_payment");
  });

  it("cancels the order when the checkout expires unpaid", async () => {
    await placeOnline();
    const id = await sessionIdOf();
    await webhook("checkout.session.expired", { id, payment_status: "unpaid" });
    expect(await orderRow()).toMatchObject({ status: "cancelled", cancel_reason: "payment_not_completed" });
  });

  it("refunds a payment that arrives after the order was cancelled", async () => {
    const res = await placeOnline();
    const id = await sessionIdOf();
    await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    await webhook("checkout.session.completed", { id, payment_status: "paid", payment_intent: `pi_${id}` });
    expect(await orderRow()).toMatchObject({ status: "cancelled", payment_status: "refunded" });
    expect(stripe.refunds).toEqual([{ payment_intent: `pi_${id}`, idempotencyKey: expect.stringMatching(/^refund-order-/) }]);
  });
});

describe("cancelling online orders", () => {
  it("refunds a paid order and says so in the email", async () => {
    const res = await placeOnline();
    const id = await sessionIdOf();
    stripe.pay(id);
    await webhook("checkout.session.completed", { id, payment_status: "paid", payment_intent: `pi_${id}` });

    const cancel = await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect(cancel.body).toMatchObject({ status: "cancelled", paymentStatus: "refunded" });
    expect(stripe.refunds).toHaveLength(1);
    expect((await emails()).at(-1).text_body).toMatch(/has been refunded/);
  });

  it("expires an open checkout without emailing", async () => {
    const res = await placeOnline();
    const id = await sessionIdOf();
    await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect(stripe.sessions.get(id).status).toBe("expired");
    expect(stripe.refunds).toHaveLength(0);
    expect(await emails()).toEqual([]);
  });

  it("refunds a checkout paid moments before cancelling (webhook not yet received)", async () => {
    const res = await placeOnline();
    stripe.pay(await sessionIdOf());
    const cancel = await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect(cancel.body).toMatchObject({ status: "cancelled", paymentStatus: "refunded" });
    expect(stripe.refunds).toHaveLength(1);
  });
});

describe("resuming payment", () => {
  it("reuses an open checkout and starts a new one after it expires", async () => {
    const res = await placeOnline();
    const token = tokenOf(res);
    const first = await sessionIdOf();

    const resume = await request(ctx.app).post(`/api/orders/${token}/checkout`);
    expect(resume.body.checkoutUrl).toBe(`https://checkout.stripe.test/${first}`);

    stripe.sessions.get(first).status = "expired";
    const fresh = await request(ctx.app).post(`/api/orders/${token}/checkout`);
    expect(fresh.body.checkoutUrl).not.toBe(resume.body.checkoutUrl);
    expect(await sessionIdOf()).not.toBe(first);
  });

  it("shows pending orders as payable", async () => {
    const res = await placeOnline();
    const view = await request(ctx.app).get(`/api/orders/${tokenOf(res)}`);
    expect(view.body).toMatchObject({ status: "pending_payment", canPay: true, canCancel: true });
  });
});

describe("payment reconciliation (missed webhooks)", () => {
  const reconciler = () =>
    createPaymentReconciler({
      pool: ctx.pool,
      payments: createStripePayments({ webhookSecret: WEBHOOK_SECRET, stripe: stripe.client }),
      orders: ctx.app.locals.orders,
      log: { error: () => {} },
    });
  const age = () => ctx.pool.query("UPDATE orders SET created_at = now() - interval '1 hour'");

  it("confirms stale orders that were actually paid", async () => {
    await placeOnline();
    stripe.pay(await sessionIdOf());
    await age();
    await reconciler().runOnce();
    expect(await orderRow()).toMatchObject({ status: "confirmed", payment_status: "paid" });
    expect(await emails()).toHaveLength(1);
  });

  it("expires and cancels stale unpaid checkouts", async () => {
    await placeOnline();
    const id = await sessionIdOf();
    await age();
    await reconciler().runOnce();
    expect(stripe.sessions.get(id).status).toBe("expired");
    expect(await orderRow()).toMatchObject({ status: "cancelled", cancel_reason: "payment_not_completed" });
  });

  it("leaves recent checkouts alone", async () => {
    await placeOnline();
    await reconciler().runOnce();
    expect((await orderRow()).status).toBe("pending_payment");
  });
});
