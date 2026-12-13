import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { setupTestApp } from "./helpers.js";

let ctx;
beforeAll(async () => {
  ctx = await setupTestApp();
});
afterAll(() => ctx.close());

describe("reverse proxy configuration", () => {
  it("warns once when requests come through a proxy that isn't trusted", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await request(ctx.app).get("/api/categories");
    expect(warn).not.toHaveBeenCalled();
    await request(ctx.app).get("/api/categories").set("X-Forwarded-For", "203.0.113.7");
    await request(ctx.app).get("/api/categories").set("X-Forwarded-For", "203.0.113.8");
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/TRUST_PROXY/);
    warn.mockRestore();
  });
});
