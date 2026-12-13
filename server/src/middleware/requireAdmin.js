import { destroySession } from "../lib/session.js";

// Admin sessions end this long after sign-in, however active they are.
export const ADMIN_SESSION_MAX_MS = 12 * 60 * 60 * 1000;

// Allows the request only for a signed-in admin whose account still exists and
// whose session is within its absolute lifetime. Sets req.admin.
export function createRequireAdmin({ pool, clock = () => new Date() }) {
  return async function requireAdmin(req, res, next) {
    const session = req.session;
    if (!session?.adminId) return res.status(401).json({ error: "Authentication required" });

    const expired = !session.loginAt || clock().getTime() - session.loginAt > ADMIN_SESSION_MAX_MS;
    const admin = expired
      ? null
      : (await pool.query("SELECT id, email FROM admins WHERE id = $1", [session.adminId])).rows[0];
    if (!admin) {
      await destroySession(req).catch(() => {});
      return res.status(401).json({
        error: expired ? "Your session has expired. Please sign in again." : "Authentication required",
      });
    }
    req.admin = admin;
    return next();
  };
}
