const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Defense in depth against CSRF on top of SameSite=Strict cookies: browsers
// always send Origin on state-changing requests, so a mismatch means the
// request came from another site. Requests without Origin (curl, server-to-
// server) can't carry the admin's cookie from a browser and are allowed.
export function sameOrigin(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next();
  let originHost;
  try {
    originHost = new URL(origin).host;
  } catch {
    return res.status(403).json({ error: "Cross-origin request blocked" });
  }
  if (originHost !== req.get("host")) {
    return res.status(403).json({ error: "Cross-origin request blocked" });
  }
  return next();
}
