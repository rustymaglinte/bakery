import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ADMIN, loginAgent, setupTestApp } from "./helpers.js";
import { createApp } from "../src/app.js";
import { createPool } from "../src/db/pool.js";

let now = Date.parse("2027-03-10T15:00:00Z");
let ctx;
beforeAll(async () => {
  ctx = await setupTestApp({ appOptions: { clock: () => new Date(now) } });
});
afterAll(() => ctx.close());

describe("admin sessions", () => {
  it("end 12 hours after sign-in, even when active", async () => {
    now = Date.parse("2027-03-10T15:00:00Z");
    const admin = await loginAgent(ctx.app);
    now += 11 * 60 * 60 * 1000;
    expect((await admin.get("/api/auth/me")).status).toBe(200);
    now += 2 * 60 * 60 * 1000;
    const res = await admin.get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/expired/);
    // and the session is gone, not just refused once
    now -= 10 * 60 * 60 * 1000;
    expect((await admin.get("/api/auth/me")).status).toBe(401);
  });

  it("stop working when the admin account is removed", async () => {
    const admin = await loginAgent(ctx.app);
    expect((await admin.get("/api/products?include=removed")).status).toBe(200);
    const { rows } = await ctx.pool.query("SELECT id, email, password_hash FROM admins");
    await ctx.pool.query("DELETE FROM admins");
    try {
      expect((await admin.get("/api/products?include=removed")).status).toBe(401);
      expect((await admin.post("/api/admin/orders/1/paid")).status).toBe(401);
    } finally {
      await ctx.pool.query("INSERT INTO admins (id, email, password_hash) VALUES ($1, $2, $3)", [
        rows[0].id,
        rows[0].email,
        rows[0].password_hash,
      ]);
    }
    expect((await loginAgent(ctx.app).then((a) => a.get("/api/auth/me"))).body).toEqual({ email: ADMIN.email });
  });
});

describe("health check", () => {
  it("reports 503 when the database is down, even with a session cookie", async () => {
    const deadPool = createPool("postgres://nobody:none@127.0.0.1:1/none");
    const app = createApp({ config: ctx.config, pool: deadPool });
    try {
      const res = await request(app).get("/api/health").set("Cookie", "bakery.sid=s%3Aabc.def");
      expect(res.status).toBe(503);
    } finally {
      await deadPool.end();
    }
  });
});
