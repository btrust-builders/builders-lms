import { redirect } from "next/navigation";

/** The shape Next hands a page for `?a=b`. */
export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Read a single value, collapsing the repeated-key case (`?a=1&a=2`) to the
 * first entry rather than silently rejecting it.
 */
export function one(
  params: Awaited<SearchParams>,
  key: string,
): string | undefined {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Read params a page cannot render without, redirecting to `fallback` if any
 * is missing. Returns them narrowed to plain strings.
 */
export async function requireParams<K extends string>(
  searchParams: SearchParams,
  keys: readonly K[],
  fallback: string,
): Promise<Record<K, string>> {
  const params = await searchParams;
  const out = {} as Record<K, string>;
  for (const key of keys) {
    const value = one(params, key);
    if (!value) redirect(fallback);
    out[key] = value;
  }
  return out;
}

/**
 * Narrow `?page=` — both questions, not just the first.
 *
 * Lesson 43's rule applied to pagination: "is it a valid page number" and "is
 * it a valid page number *for this record*" are different questions, and
 * answering only the first renders an empty table for `?page=999`. Clamps
 * rather than 404s, because a page that ran off the end is a stale link, not a
 * missing resource.
 */
export function asPage(value: string | undefined, totalPages: number) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) return 1;
  return Math.min(n, Math.max(1, totalPages));
}
