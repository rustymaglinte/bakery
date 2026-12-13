import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { HttpError } from "../lib/httpError.js";
import { verifyPassword } from "../lib/passwords.js";
import {
  SESSION_COOKIE,
  destroySession,
  regenerateSession,
  saveSession,
  sessionCookieOptions,
} from "../lib/session.js";

const loginSchema = z.object({
  email: z.string({ error: "Email is required" }).trim().min(1, "Email is required").max(254),
  password: z.string({ error: "Password is required" }).min(1, "Password is required").max(200),
});

export function authRouter({ config, pool, requireAdmin, clock = () => new Date() }) {
  const router = Router();

  // Brute-force protection: failed attempts per IP in a 15-minute window.
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.loginRateLimit,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many login attempts. Try again in 15 minutes." },
  });

  router.post("/login", loginLimiter, async (req, res) => {
    const { email, password } = loginSchema.parse(req.body ?? {});
    const { rows } = await pool.query(
      "SELECT id, email, password_hash FROM admins WHERE lower(email) = lower($1)",
      [email],
    );
    const admin = rows[0];
    // Always run a hash comparison so timing doesn't reveal unknown emails.
    const valid = await verifyPassword(password, admin?.password_hash);
    if (!admin || !valid) throw new HttpError(401, "Invalid email or password");

    // New session ID on login prevents session fixation.
    await regenerateSession(req);
    req.session.adminId = admin.id;
    req.session.loginAt = clock().getTime();
    await saveSession(req);
    res.json({ email: admin.email });
  });

  router.post("/logout", async (req, res) => {
    if (req.session) await destroySession(req);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions(config));
    res.status(204).end();
  });

  router.get("/me", requireAdmin, (req, res) => {
    res.json({ email: req.admin.email });
  });

  return router;
}
