// Zod at the API boundary: a request part that doesn't match its schema is a
// 400 with a flat list of what's wrong (tech-core: structured Zod errors).
import type { z } from "zod";
import { BadRequestError } from "./errors";

export function parseWith<S extends z.ZodType>(
  schema: S,
  value: unknown
): z.infer<S> {
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  const details = result.error.issues
    .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
    .join("; ");
  throw new BadRequestError(details);
}
