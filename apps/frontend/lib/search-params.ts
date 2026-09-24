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
