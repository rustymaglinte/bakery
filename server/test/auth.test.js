import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { ADMIN, loginAgent, setupTestApp } from "./helpers.js";

let ctx;
beforeAll(async () => {
  ctx = await setupTestApp({ env: { LOGIN_RATE_LIMIT: "5" } });
});
afterAll(() => ctx.close());

describe("auth", () => {
  it("rejects /me without a session", async () => {
    const res = await request(ctx.app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("validates the login body", async () => {
    const res = await request(ctx.app).post("/api/auth/login").send({});
    expect(res.status).toBe(400);
    expect(res.body.fields).toMatchObject({
      email: expect.any(String),
      password: expect.any(String),
    });
  });

  it("rejects a wrong password and an unknown email with the same message", async () => {
    const wrongPassword = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email: ADMIN.email, password: "nope" });
    const unknownEmail = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email: "someone@else.test", password: "nope" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error).toBe(unknownEmail.body.error);
  });

  it("logs in with a hardened session cookie, case-insensitive email", async () => {
    const res = await request(ctx.app)
      .post("/api/auth/login")
      .send({ email: ADMIN.email.toUpperCase(), password: ADMIN.password });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ email: ADMIN.email });
    const cookie = res.headers["set-cookie"].join(";");
    expect(cookie).toMatch(/bakery\.sid=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
  });

  it("keeps the session for /me and ends it on logout", async () => {
    const agent = await loginAgent(ctx.app);
    expect((await agent.get("/api/auth/me")).body).toEqual({ email: ADMIN.email });

    expect((await agent.post("/api/auth/logout")).status).toBe(204);
    expect((await agent.get("/api/auth/me")).status).toBe(401);
  });

  it("blocks cross-origin login attempts", async () => {
    const res = await request(ctx.app)
      .post("/api/auth/login")
      .set("Origin", "https://evil.example")
      .send(ADMIN);
    expect(res.status).toBe(403);
  });

  // Runs last: it exhausts the per-IP limit for this app instance.
  it("rate-limits repeated failed logins", async () => {
    let last;
    for (let i = 0; i < 6; i++) {
      last = await request(ctx.app)
        .post("/api/auth/login")
        .send({ email: ADMIN.email, password: `wrong-${i}` });
    }
    expect(last.status).toBe(429);
  });
});
