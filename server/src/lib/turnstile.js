const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

// Cloudflare Turnstile bot check. Without a secret key (local dev, tests) the
// check is skipped. If Cloudflare can't be reached the order is refused
// rather than letting unchecked traffic through.
export function createTurnstileVerifier(secretKey, { fetchImpl = fetch } = {}) {
  return {
    enabled: Boolean(secretKey),
    async verify(token, remoteIp) {
      if (!secretKey) return { ok: true };
      if (!token) return { ok: false, reason: "missing" };
      try {
        const res = await fetchImpl(VERIFY_URL, {
          method: "POST",
          body: new URLSearchParams({ secret: secretKey, response: token, remoteip: remoteIp ?? "" }),
          signal: AbortSignal.timeout(5000),
        });
        const data = await res.json();
        return data.success ? { ok: true } : { ok: false, reason: "rejected" };
      } catch {
        return { ok: false, reason: "unavailable" };
      }
    },
  };
}
