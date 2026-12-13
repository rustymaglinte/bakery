import { describe, expect, it, vi } from "vitest";
import { createTurnstileVerifier } from "../src/lib/turnstile.js";

const respond = (data) => vi.fn().mockResolvedValue({ json: async () => data });
const verifier = (fetchImpl, secret = "real-secret") =>
  createTurnstileVerifier(secret, { expectedHostname: "mybakery.com", fetchImpl });

describe("Turnstile verification", () => {
  it("accepts a token issued on this site for the order form", async () => {
    const result = await verifier(respond({ success: true, hostname: "mybakery.com", action: "order" })).verify("t");
    expect(result).toEqual({ ok: true });
  });

  it("rejects a token issued on another hostname", async () => {
    const result = await verifier(respond({ success: true, hostname: "evil.example", action: "order" })).verify("t");
    expect(result).toEqual({ ok: false, reason: "wrong_hostname" });
  });

  it("rejects a token issued for a different action", async () => {
    const result = await verifier(respond({ success: true, hostname: "mybakery.com", action: "login" })).verify("t");
    expect(result).toEqual({ ok: false, reason: "wrong_action" });
  });

  it("skips the hostname check for Cloudflare's test secret", async () => {
    const fetchImpl = respond({ success: true, hostname: "example.com", action: "order" });
    const result = await verifier(fetchImpl, "1x0000000000000000000000000000000AA").verify("t");
    expect(result).toEqual({ ok: true });
  });

  it("refuses when Cloudflare can't be reached", async () => {
    const result = await verifier(vi.fn().mockRejectedValue(new Error("down"))).verify("t");
    expect(result).toEqual({ ok: false, reason: "unavailable" });
  });

  it("is skipped entirely without a secret key", async () => {
    const fetchImpl = vi.fn();
    expect(await createTurnstileVerifier(null, { fetchImpl }).verify(undefined)).toEqual({ ok: true });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
