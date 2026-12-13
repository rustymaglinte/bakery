import { rateLimit } from "express-rate-limit";

// Per-IP rate limit with standard headers and a JSON error body.
// Counts are kept in memory, so each app instance limits separately.
export function createRateLimit({ limit, windowMs, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: message },
  });
}
