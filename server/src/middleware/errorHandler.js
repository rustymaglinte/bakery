import multer from "multer";
import { ZodError } from "zod";
import { HttpError } from "../lib/httpError.js";

const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: "Image must be 5 MB or smaller",
  LIMIT_FILE_COUNT: "Only one image can be uploaded",
  LIMIT_UNEXPECTED_FILE: "Unexpected file field; use \"image\"",
};

// Converts known error types into JSON responses; anything else is a 500.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    const fields = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    return res.status(400).json({ error: "Validation failed", fields });
  }

  if (err instanceof multer.MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({
      error: MULTER_MESSAGES[err.code] ?? "Invalid upload",
      fields: { image: MULTER_MESSAGES[err.code] ?? err.message },
    });
  }

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { fields: err.details }) });
  }

  // Malformed JSON body
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON body" });
  }

  // Other client errors raised by Express middleware (e.g. a missing static file)
  const status = err.status ?? err.statusCode;
  if (status >= 400 && status < 500) {
    return res.status(status).json({ error: status === 404 ? "Not found" : "Bad request" });
  }

  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
}
