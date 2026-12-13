import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { setupTestApp } from "./helpers.js";
import { createMaintenance } from "../src/maintenance.js";

let ctx;
let maintenance;
beforeAll(async () => {
  ctx = await setupTestApp();
  maintenance = createMaintenance({
    pool: ctx.pool,
    retention: { sentEmailDays: 3, failedEmailDays: 30, customerDataDays: 365 },
  });
});
afterAll(() => ctx.close());
beforeEach(() => ctx.pool.query("DELETE FROM orders; DELETE FROM email_outbox;"));

async function email(status, ageDays) {
  await ctx.pool.query(
    `INSERT INTO email_outbox (to_address, subject, text_body, html_body, status, created_at, sent_at)
     VALUES ('a@test.local', $1, 'link', 'link', $2, now() - make_interval(days => $3),
             CASE WHEN $2 = 'sent' THEN now() - make_interval(days => $3) END)`,
    [`${status}-${ageDays}`, status, ageDays],
  );
}

let n = 0;
async function order({ status, pickupDaysAgo, paymentMethod = "pickup", paymentStatus = "unpaid" }) {
  n++;
  const { rows } = await ctx.pool.query(
    `INSERT INTO orders (number, token_nonce, token_hash, status, payment_method, payment_status,
       customer_name, customer_email, customer_phone, notes, pickup_date, pickup_hour, total_cents, idempotency_key)
     VALUES ($1, 'nonce', $2, $3, $4, $5, 'Dana', 'dana@example.test', '5855551234', 'note',
             (now() - make_interval(days => $6))::date, 9, 1000, gen_random_uuid())
     RETURNING id`,
    [`MB-TEST${n}`, `hash${n}`, status, paymentMethod, paymentStatus, pickupDaysAgo],
  );
  return rows[0].id;
}

describe("data retention", () => {
  it("deletes sent emails after 3 days and failed ones after 30", async () => {
    await email("sent", 1);
    await email("sent", 4);
    await email("failed", 10);
    await email("failed", 31);
    await email("pending", 40);

    expect(await maintenance.runOnce()).toMatchObject({ sentEmailsDeleted: 1, failedEmailsDeleted: 1 });
    const { rows } = await ctx.pool.query("SELECT subject FROM email_outbox ORDER BY subject");
    expect(rows.map((r) => r.subject)).toEqual(["failed-10", "pending-40", "sent-1"]);
  });

  it("anonymizes finished orders a year after pickup but keeps totals", async () => {
    const old = await order({ status: "picked_up", pickupDaysAgo: 400 });
    const recent = await order({ status: "picked_up", pickupDaysAgo: 100 });
    const owedRefund = await order({ status: "cancelled", pickupDaysAgo: 400, paymentMethod: "online", paymentStatus: "paid" });

    expect((await maintenance.runOnce()).ordersAnonymized).toBe(1);
    expect((await maintenance.runOnce()).ordersAnonymized).toBe(0);

    const { rows } = await ctx.pool.query(
      "SELECT id, customer_name, customer_email, customer_phone, notes, total_cents FROM orders ORDER BY id",
    );
    const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
    expect(byId[old]).toMatchObject({
      customer_name: "Removed",
      customer_email: "removed@invalid",
      customer_phone: "0000000",
      notes: "",
      total_cents: 1000,
    });
    expect(byId[recent].customer_email).toBe("dana@example.test");
    expect(byId[owedRefund].customer_email).toBe("dana@example.test");
  });
});
