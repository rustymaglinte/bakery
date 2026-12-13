import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { loginAgent, setupTestApp } from "./helpers.js";

const now = new Date("2027-03-10T15:00:00Z"); // Wednesday 10 AM in Rochester
let ctx;
let admin;
let ids;

beforeAll(async () => {
  ctx = await setupTestApp({ appOptions: { clock: () => now } });
  admin = await loginAgent(ctx.app);
  const { rows } = await ctx.pool.query("SELECT id, name FROM products");
  ids = Object.fromEntries(rows.map((r) => [r.name, r.id]));
});
afterAll(() => ctx.close());
beforeEach(() => ctx.pool.query("DELETE FROM orders; DELETE FROM email_outbox;"));

let n = 0;
async function placePickupOrder(items, { pickupDate = "2027-03-11", pickupHour = 9 } = {}) {
  n++;
  const res = await request(ctx.app)
    .post("/api/orders")
    .send({
      items,
      pickupDate,
      pickupHour,
      name: `Customer ${n}`,
      email: `c${n}@example.test`,
      phone: `58555510${String(n).padStart(2, "0")}`,
      paymentMethod: "pickup",
      idempotencyKey: randomUUID(),
    });
  expect(res.status).toBe(201);
  const { rows } = await ctx.pool.query("SELECT id FROM orders WHERE number = $1", [res.body.number]);
  return rows[0].id;
}

const outboxSubjects = async () =>
  (await ctx.pool.query("SELECT subject FROM email_outbox ORDER BY id")).rows.map((r) => r.subject);

describe("admin orders", () => {
  it("requires login", async () => {
    expect((await request(ctx.app).get("/api/admin/orders")).status).toBe(401);
    expect((await request(ctx.app).post("/api/admin/orders/1/status").send({ status: "ready" })).status).toBe(401);
  });

  it("lists a day's orders with a combined prep list", async () => {
    await placePickupOrder([
      { productId: ids["Banana Muffin"], quantity: 6 },
      { productId: ids["Butter Croissant"], quantity: 2 },
    ]);
    await placePickupOrder([{ productId: ids["Banana Muffin"], quantity: 4 }], { pickupHour: 8 });
    const cancelled = await placePickupOrder([{ productId: ids["Butter Croissant"], quantity: 10 }]);
    await admin.post(`/api/admin/orders/${cancelled}/cancel`);
    await placePickupOrder([{ productId: ids["Butter Croissant"], quantity: 1 }], { pickupDate: "2027-03-12" });

    const res = await admin.get("/api/admin/orders?date=2027-03-11");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ date: "2027-03-11", dateLabel: "Thursday, March 11", today: "2027-03-10" });
    expect(res.body.orders.map((o) => o.pickupHour)).toEqual([8, 9, 9]);
    expect(res.body.orders[0]).toMatchObject({
      customerEmail: expect.stringMatching(/@example\.test$/),
      customerPhone: expect.stringMatching(/^\d+$/),
      pickupWindowLabel: "8 AM – 9 AM",
      items: [{ name: "Banana Muffin", quantity: 4, unitPriceCents: 350 }],
    });
    expect(res.body.prepList).toEqual([
      { productId: ids["Banana Muffin"], name: "Banana Muffin", quantity: 10 },
      { productId: ids["Butter Croissant"], name: "Butter Croissant", quantity: 2 },
    ]);
    expect(res.body.upcoming).toEqual([
      { date: "2027-03-11", label: "Thursday, March 11", orders: 2 },
      { date: "2027-03-12", label: "Friday, March 12", orders: 1 },
    ]);
  });

  it("defaults to today and validates the date", async () => {
    expect((await admin.get("/api/admin/orders")).body.date).toBe("2027-03-10");
    expect((await admin.get("/api/admin/orders?date=03/11/2027")).status).toBe(400);
    expect((await admin.get("/api/admin/orders?date=2027-00-10")).status).toBe(400);
    expect((await admin.post("/api/admin/orders/3000000000/paid")).status).toBe(404);
  });

  it("moves an order through ready and picked up, emailing when ready", async () => {
    const id = await placePickupOrder([{ productId: ids["Banana Muffin"], quantity: 1 }]);
    await ctx.pool.query("DELETE FROM email_outbox");

    const ready = await admin.post(`/api/admin/orders/${id}/status`).send({ status: "ready" });
    expect(ready.body).toEqual({ id, status: "ready" });
    expect(await outboxSubjects()).toEqual([expect.stringMatching(/is ready for pickup$/)]);

    expect((await admin.post(`/api/admin/orders/${id}/paid`)).body.paymentStatus).toBe("paid");
    expect((await admin.post(`/api/admin/orders/${id}/status`).send({ status: "picked_up" })).body.status).toBe("picked_up");
    expect((await admin.post(`/api/admin/orders/${id}/paid`)).status).toBe(409);
  });

  it("rejects impossible status changes", async () => {
    const id = await placePickupOrder([{ productId: ids["Banana Muffin"], quantity: 1 }]);
    await admin.post(`/api/admin/orders/${id}/cancel`);
    const res = await admin.post(`/api/admin/orders/${id}/status`).send({ status: "ready" });
    expect(res.status).toBe(409);
    expect((await admin.post(`/api/admin/orders/${id}/status`).send({ status: "baked" })).status).toBe(400);
    expect((await admin.post("/api/admin/orders/99999/status").send({ status: "ready" })).status).toBe(404);
  });

  it("can cancel after the customer cutoff and record a no-show", async () => {
    const late = await placePickupOrder([{ productId: ids["Banana Muffin"], quantity: 1 }]);
    const res = await admin.post(`/api/admin/orders/${late}/cancel`);
    expect(res.body.status).toBe("cancelled");

    const missed = await placePickupOrder([{ productId: ids["Banana Muffin"], quantity: 1 }]);
    expect((await admin.post(`/api/admin/orders/${missed}/status`).send({ status: "no_show" })).body.status).toBe("no_show");
  });
});
