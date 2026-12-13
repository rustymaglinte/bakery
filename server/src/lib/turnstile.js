const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const TURNSTILE_ACTION = "order";

// Cloudflare's documented test secrets (always pass/fail) report a dummy
// hostname, so the hostname check is skipped for them.
const isTestSecret = (key) => /^[123]x0+AA$/.test(key);

// Cloudflare Turnstile bot check. Without a secret key (local dev, tests) the
// check is skipped. If Cloudflare can't be reached the order is refused
// rather than letting unchecked traffic through. A token is only accepted if
// it was issued on this site's hostname for the order form's action.
export function createTurnstileVerifier(secretKey, { expectedHostname, fetchImpl = fetch } = {}) {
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
        if (!data.success) return { ok: false, reason: "rejected" };
        if (data.action !== TURNSTILE_ACTION) return { ok: false, reason: "wrong_action" };
        if (expectedHostname && !isTestSecret(secretKey) && data.hostname !== expectedHostname) {
          return { ok: false, reason: "wrong_hostname" };
        }
        return { ok: true };
      } catch {
        return { ok: false, reason: "unavailable" };
      }
    },
  };
}
