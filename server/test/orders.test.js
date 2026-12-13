import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { setupTestApp } from "./helpers.js";

// Wednesday 10 March 2027, 10:00 in Rochester
const WED_MORNING = new Date("2027-03-10T15:00:00Z");
let now = WED_MORNING;
let turnstileOk = true;

let ctx;
let ids; // product name -> id

beforeAll(async () => {
  ctx = await setupTestApp({
    env: { BAKERY_NOTIFY_EMAIL: "kitchen@bakery.test" },
    appOptions: {
      clock: () => now,
      turnstile: { verify: async () => (turnstileOk ? { ok: true } : { ok: false, reason: "rejected" }) },
    },
  });
  const { rows } = await ctx.pool.query("SELECT id, name FROM products");
  ids = Object.fromEntries(rows.map((r) => [r.name, r.id]));
});
afterAll(() => ctx.close());
beforeEach(async () => {
  now = WED_MORNING;
  turnstileOk = true;
  await ctx.pool.query("DELETE FROM orders; DELETE FROM email_outbox;");
});

let phoneCounter = 0;
const order = (overrides = {}) => ({
  items: [
    { productId: ids["Banana Muffin"], quantity: 6 },
    { productId: ids["Butter Croissant"], quantity: 2 },
  ],
  pickupDate: "2027-03-11",
  pickupHour: 9,
  name: "Dana Customer",
  email: `dana${++phoneCounter}@example.test`,
  phone: `(585) 555-${String(1000 + phoneCounter).slice(-4)}`,
  notes: "",
  paymentMethod: "pickup",
  idempotencyKey: randomUUID(),
  ...overrides,
});

const place = (body) => request(ctx.app).post("/api/orders").send(body);
const outbox = async () =>
  (await ctx.pool.query("SELECT to_address, subject, text_body FROM email_outbox ORDER BY id")).rows;
const tokenOf = (res) => res.body.managePath.split("/").pop();

describe("ordering options", () => {
  it("lists pickup dates and windows", async () => {
    const res = await request(ctx.app).get("/api/ordering/options");
    expect(res.status).toBe(200);
    expect(res.body.pickupDates[0]).toMatchObject({ date: "2027-03-11", label: "Thursday, March 11" });
    expect(res.body.pickupDates[0].windows[0]).toEqual({ hour: 8, label: "8 AM – 9 AM" });
    expect(res.body.onlinePayments).toBe(false);
    expect(res.body.cutoffLabel).toBe("6 PM");
    expect(res.body.pickupHours).toEqual({ open: "Tuesday–Sunday, 8 AM – 5 PM", closed: "Closed Mondays" });
  });
});

describe("placing a pay-at-pickup order", () => {
  it("confirms the order, prices it on the server and emails the customer and bakery", async () => {
    const body = order({ items: [{ productId: ids["Banana Muffin"], quantity: 6, priceCents: 1 }] });
    const res = await place(body);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: "confirmed", number: expect.stringMatching(/^MB-[A-Z2-9]{6}$/) });
    expect(res.body.managePath).toMatch(/^\/orders\/[A-Za-z0-9_-]{43}$/);

    const { rows } = await ctx.pool.query("SELECT * FROM orders");
    expect(rows[0]).toMatchObject({
      status: "confirmed",
      payment_method: "pickup",
      payment_status: "unpaid",
      total_cents: 6 * 350,
      customer_phone: body.phone.replace(/\D/g, ""),
      pickup_date: "2027-03-11",
    });

    const emails = await outbox();
    expect(emails.map((e) => e.to_address)).toEqual([body.email, "kitchen@bakery.test"]);
    expect(emails[0].subject).toMatch(`Order ${res.body.number} confirmed`);
    expect(emails[0].text_body).toContain(`http://localhost:3000${res.body.managePath}`);
    expect(emails[0].text_body).toContain("Pay at pickup: $21.00");
  });

  it("shows the order through its private link only", async () => {
    const res = await place(order());
    const view = await request(ctx.app).get(`/api/orders/${tokenOf(res)}`);
    expect(view.status).toBe(200);
    expect(view.headers["cache-control"]).toBe("no-store");
    expect(view.body).toMatchObject({
      number: res.body.number,
      status: "confirmed",
      pickupDateLabel: "Thursday, March 11",
      pickupWindowLabel: "9 AM – 10 AM",
      totalCents: 6 * 350 + 2 * 375,
      canCancel: true,
      canPay: false,
    });
    expect(view.body.items).toHaveLength(2);
    expect(view.body).not.toHaveProperty("customerEmail");

    const wrongToken = "A".repeat(43);
    expect((await request(ctx.app).get(`/api/orders/${wrongToken}`)).status).toBe(404);
    expect((await request(ctx.app).get(`/api/orders/${res.body.number}`)).status).toBe(404);
  });

  it("returns the same order when a submission is retried", async () => {
    const body = order();
    const first = await place(body);
    const again = await place(body);
    expect(again.status).toBe(200);
    expect(again.body).toMatchObject({
      number: first.body.number,
      duplicate: true,
      managePath: first.body.managePath,
    });

    const [a, b] = await Promise.all([place({ ...body, idempotencyKey: randomUUID() }), place(body)]);
    expect([a.status, b.status].sort()).toEqual([200, 400]); // second order blocked by pay-at-pickup limit
    const { rows } = await ctx.pool.query("SELECT count(*)::int AS n FROM orders");
    expect(rows[0].n).toBe(1);
  });

  it("creates exactly one order when identical submissions arrive together", async () => {
    const body = order({ paymentMethod: "pickup" });
    const results = await Promise.all([place(body), place(body), place(body)]);
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const { rows } = await ctx.pool.query("SELECT count(*)::int AS n FROM orders");
    expect(rows[0].n).toBe(1);
  });
});

describe("order validation", () => {
  it.each([
    [{ items: [] }, "items"],
    [{ email: "not-an-email" }, "email"],
    [{ phone: "12" }, "phone"],
    [{ name: " " }, "name"],
    [{ paymentMethod: "bitcoin" }, "paymentMethod"],
    [{ pickupDate: "2027-03-10" }, "pickupDate"], // today: needs a day's notice
    [{ pickupDate: "2027-03-15" }, "pickupDate"], // Monday: closed
    [{ pickupHour: 17 }, "pickupHour"],
    [{ notes: "x".repeat(501) }, "notes"],
    [{ pickupDate: "2027-13-01" }, "pickupDate"], // impossible month
    [{ items: [{ productId: 3_000_000_000, quantity: 1 }] }, "items.0.productId"], // beyond integer range
  ])("rejects %j", async (overrides, field) => {
    const res = await place(order(overrides));
    expect(res.status).toBe(400);
    expect(res.body.fields[field]).toBeDefined();
  });

  it("enforces per-order limits", async () => {
    const res = await place(order({ items: [{ productId: ids["Mini Apple Tarts (2)"], quantity: 6 }] }));
    expect(res.status).toBe(400);
    expect(res.body.fields.items).toEqual(["You can order up to 5 of Mini Apple Tarts (2) per order"]);
  });

  it("rejects removed products", async () => {
    await ctx.pool.query("UPDATE products SET removed_at = now() WHERE id = $1", [ids["Banana Muffin"]]);
    try {
      const res = await place(order());
      expect(res.body.fields.items).toEqual(["Banana Muffin is no longer available"]);
    } finally {
      await ctx.pool.query("UPDATE products SET removed_at = NULL WHERE id = $1", [ids["Banana Muffin"]]);
    }
  });

  it("refuses tomorrow's pickup after the 6 pm cutoff", async () => {
    now = new Date("2027-03-10T23:00:00Z");
    const res = await place(order());
    expect(res.body.fields.pickupDate).toMatch(/one day's notice/);
  });

  it("requires the bot check to pass", async () => {
    turnstileOk = false;
    const res = await place(order());
    expect(res.status).toBe(400);
    expect(res.body.fields.turnstile).toBeDefined();
  });
});

describe("pay-at-pickup safeguards", () => {
  it("requires online payment for cakes", async () => {
    const res = await place(order({ items: [{ productId: ids["Chocolate Drip Cake"], quantity: 1 }] }));
    expect(res.status).toBe(400);
    expect(res.body.fields.paymentMethod).toMatch(/cakes need to be paid online/);
  });

  it("refuses online payment when Stripe isn't configured", async () => {
    const res = await place(order({ paymentMethod: "online" }));
    expect(res.status).toBe(400);
    expect(res.body.fields.paymentMethod).toBeDefined();
  });

  it("allows one open pay-at-pickup order per email or phone", async () => {
    const first = order();
    expect((await place(first)).status).toBe(201);

    const sameEmail = await place(order({ email: first.email.toUpperCase() }));
    expect(sameEmail.status).toBe(400);
    expect(sameEmail.body.fields.paymentMethod).toMatch(/already have an upcoming order/);

    const samePhone = await place(order({ phone: first.phone.replace(/\D/g, "") }));
    expect(samePhone.status).toBe(400);
  });

  it("allows a new pay-at-pickup order once the previous one is cancelled", async () => {
    const first = order();
    const res = await place(first);
    await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect((await place(order({ email: first.email, phone: first.phone }))).status).toBe(201);
  });

  it("blocks pay at pickup after a no-show", async () => {
    const first = order();
    await place(first);
    await ctx.pool.query("UPDATE orders SET status = 'no_show'");
    const res = await place(order({ phone: first.phone }));
    expect(res.status).toBe(400);
    expect(res.body.fields.paymentMethod).toMatch(/pay online/);
  });

  it("can't be bypassed by sending orders at the same time", async () => {
    const phone = "585-555-9999";
    const results = await Promise.all(
      [1, 2, 3, 4].map((i) => place(order({ phone, email: `race${i}@example.test` }))),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
  });
});

describe("cancelling through the private link", () => {
  it("cancels before the cutoff and emails the customer", async () => {
    const res = await place(order());
    await ctx.pool.query("DELETE FROM email_outbox");

    const cancel = await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect(cancel.status).toBe(200);
    expect(cancel.body).toMatchObject({ status: "cancelled", canCancel: false });
    const emails = await outbox();
    expect(emails).toHaveLength(1);
    expect(emails[0].subject).toBe(`Order ${res.body.number} cancelled`);

    expect((await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`)).status).toBe(409);
  });

  it("refuses after the cutoff the day before pickup", async () => {
    const res = await place(order());
    now = new Date("2027-03-10T23:30:00Z"); // 6:30 pm, pickup tomorrow
    const view = await request(ctx.app).get(`/api/orders/${tokenOf(res)}`);
    expect(view.body.canCancel).toBe(false);
    const cancel = await request(ctx.app).post(`/api/orders/${tokenOf(res)}/cancel`);
    expect(cancel.status).toBe(409);
    expect(cancel.body.error).toMatch(/call the bakery/);
  });

  it("stops working a week after pickup", async () => {
    const res = await place(order());
    now = new Date("2027-03-18T15:00:00Z");
    expect((await request(ctx.app).get(`/api/orders/${tokenOf(res)}`)).status).toBe(200);
    now = new Date("2027-03-19T15:00:00Z");
    expect((await request(ctx.app).get(`/api/orders/${tokenOf(res)}`)).status).toBe(404);
  });
});
