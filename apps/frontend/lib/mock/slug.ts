/**
 * Slug helpers shared by the fixture modules.
 *
 * Extracted from `lib/mock/pathways.ts` when cohorts needed the same two
 * functions. A third copy is where drift starts, and the drift would be
 * invisible: two slugifiers that disagree only on punctuation produce URLs that
 * work until the day one of them doesn't.
 *
 * The two callers differ in exactly two things — the fallback word and what
 * counts as taken — so both are parameters and nothing else is.
 */
export function slugify(title: string, fallback: string) {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  // A title of only emoji or CJK slugifies to nothing, and an empty segment is
  // a different route entirely.
  return slug || fallback;
}

/**
 * `slugify`, then `-2 … -99`, then a uuid suffix. `taken` is supplied by the
 * caller because each fixture module owns its own namespace and its own
 * reserved route segments.
 */
export function uniqueSlug(title: string, taken: (slug: string) => boolean, fallback: string) {
  const base = slugify(title, fallback);
  if (!taken(base)) return base;
  for (let n = 2; n < 100; n++) {
    if (!taken(`${base}-${n}`)) return `${base}-${n}`;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * A fixture person's handle and email, derived from their name.
 *
 * Third copy of `name.toLowerCase().replace(/\s+/g, "")` — the cohort roster,
 * the cohort faculty seed and now the self-paced roster — which is the trigger
 * this module's own docblock names.
 */
export const handleOf = (name: string) => name.toLowerCase().replace(/\s+/g, "");
export const fixtureEmail = (name: string) => `${handleOf(name)}@gmail.com`;
