import "server-only";
import logger from "@/lib/logger";
import { oneOf } from "@/lib/validation/pathway-options";

/**
 * `oneOf`, but it says something when it falls back.
 *
 * Every vocabulary on the wire is a plain string: the backend constrains them
 * with CHECK constraints, which ts-rs cannot express as a union. The CHECKs
 * make an out-of-set value impossible today, so a fallback can only fire when
 * the database and the TS vocabulary have drifted — and because the fallbacks
 * are themselves legitimate values, the screen would look entirely correct
 * while being wrong. Logged rather than thrown: one bad field must not blank
 * a page.
 *
 * Shared by every `lib/api/*` mapper. Three copies is how the log payload
 * drifts.
 */
export function narrowed<T extends string>(
  resource: string,
  id: string,
  field: string,
  value: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const narrow = oneOf(value, allowed, fallback);
  if (narrow !== value) {
    logger.warn({ resource, id, field, value }, "value outside the known vocabulary");
  }
  return narrow;
}

/**
 * `narrowed`, for a list: every value in `allowed` survives, anything else is
 * dropped — with the same log line, so one query finds drift in either.
 * Dropped rather than replaced: a fallback label would claim an audience
 * nobody chose.
 */
export function narrowedList<T extends string>(
  resource: string,
  id: string,
  field: string,
  values: readonly string[],
  allowed: readonly T[],
): T[] {
  const kept = values.filter((value): value is T => (allowed as readonly string[]).includes(value));
  if (kept.length !== values.length) {
    logger.warn({ resource, id, field, value: values }, "value outside the known vocabulary");
  }
  return kept;
}
