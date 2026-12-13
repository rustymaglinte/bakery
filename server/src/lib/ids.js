import { z } from "zod";
import { notFound } from "./httpError.js";

// Largest value of a PostgreSQL integer column
export const MAX_INT = 2_147_483_647;

const idSchema = z.coerce.number().int().positive().max(MAX_INT);

// Parses a numeric ID from a URL; anything invalid is "not found".
export function parseId(raw, what) {
  const result = idSchema.safeParse(raw);
  if (!result.success) throw notFound(what);
  return result.data;
}
