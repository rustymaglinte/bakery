import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setupTestApp } from "./helpers.js";
import { enqueueEmail } from "../src/email/outbox.js";
import { createEmailWorker } from "../src/email/worker.js";
import { orderConfirmedEmail } from "../src/email/templates.js";

let ctx;
const quietLog = { info: () => {}, error: () => {} };

beforeAll(async () => {
  ctx = await setupTestApp();
});
afterAll(() => ctx.close());
beforeEach(() => ctx.pool.query("DELETE FROM email_outbox"));

const outbox = async () =>
  (await ctx.pool.query("SELECT to_address, status, attempts, last_error FROM email_outbox ORDER BY id")).rows;

const queue = (to) => enqueueEmail(ctx.pool, { to, subject: "Hi", text: "Hello", html: "<p>Hello</p>" });

describe("email outbox worker", () => {
  it("sends pending emails once", async () => {
    const transport = { sendMail: vi.fn().mockResolvedValue({}) };
    const worker = createEmailWorker({ pool: ctx.pool, transport, from: "Bakery <b@test>", log: quietLog });
    await queue("a@test.local");
    await queue("b@test.local");

    expect(await worker.runOnce()).toBe(2);
    expect(await worker.runOnce()).toBe(0);
    expect(transport.sendMail).toHaveBeenCalledTimes(2);
    expect(transport.sendMail.mock.calls[0][0]).toMatchObject({
      from: "Bakery <b@test>",
      to: "a@test.local",
      subject: "Hi",
    });
    expect((await outbox()).map((e) => e.status)).toEqual(["sent", "sent"]);
  });

  it("retries later when sending fails, without blocking other emails", async () => {
    const transport = {
      sendMail: vi.fn(async ({ to }) => {
        if (to === "down@test.local") throw new Error("SMTP unavailable");
      }),
    };
    const worker = createEmailWorker({ pool: ctx.pool, transport, from: "x@test", log: quietLog });
    await queue("down@test.local");
    await queue("ok@test.local");

    await worker.runOnce();
    const [failed, ok] = await outbox();
    expect(failed).toMatchObject({ status: "pending", attempts: 1, last_error: "SMTP unavailable" });
    expect(ok.status).toBe("sent");

    // Not retried before its next attempt time
    await worker.runOnce();
    expect(transport.sendMail).toHaveBeenCalledTimes(2);
  });

  it("gives up after the last retry", async () => {
    const transport = { sendMail: vi.fn().mockRejectedValue(new Error("rejected")) };
    const worker = createEmailWorker({ pool: ctx.pool, transport, from: "x@test", log: quietLog });
    await queue("bad@test.local");
    for (let i = 0; i < 8; i++) {
      await worker.runOnce();
      await ctx.pool.query("UPDATE email_outbox SET next_attempt_at = now()");
    }
    expect((await outbox())[0]).toMatchObject({ status: "failed", attempts: 8 });
    expect(transport.sendMail).toHaveBeenCalledTimes(8);
  });

  it("never sends the same email twice when workers run concurrently", async () => {
    const transport = {
      sendMail: vi.fn(() => new Promise((resolve) => setTimeout(resolve, 20))),
    };
    for (let i = 0; i < 6; i++) await queue(`c${i}@test.local`);
    const workers = [1, 2, 3].map(() =>
      createEmailWorker({ pool: ctx.pool, transport, from: "x@test", log: quietLog }),
    );
    await Promise.all(workers.map((w) => w.runOnce()));
    expect(transport.sendMail).toHaveBeenCalledTimes(6);
    expect(new Set(transport.sendMail.mock.calls.map(([m]) => m.to)).size).toBe(6);
  });
});

describe("email templates", () => {
  it("escapes customer-provided text in HTML", () => {
    const email = orderConfirmedEmail(
      {
        number: "MB-TEST1",
        customer_name: '<script>alert("x")</script>',
        customer_email: "c@test.local",
        pickup_date: "2027-03-11",
        pickup_hour: 9,
        payment_status: "unpaid",
        total_cents: 700,
      },
      [{ quantity: 2, product_name: "Banana <b>Muffin</b>", unit_price_cents: 350 }],
      "http://localhost:3000/orders/abc",
    );
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("Banana &lt;b&gt;Muffin&lt;/b&gt;");
    expect(email.text).toContain("Pickup: Thursday, March 11, 9 AM – 10 AM");
    expect(email.text).toContain("Pay at pickup: $7.00");
    expect(email.text).toContain("http://localhost:3000/orders/abc");
  });
});
