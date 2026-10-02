/**
 * A fixture person's handle and email, derived from their name — for the
 * seeded populations in `lib/mock/analytics.ts`.
 *
 * The slug helpers that used to live here went when the last fixture that
 * minted slugs did: pathways, cohorts and groups are all server-minted now
 * (`apps/backend/src/services/slug.rs`). The backend's `handle` derivation
 * matches `handleOf` — lowercase, all whitespace removed.
 */
export const handleOf = (name: string) => name.toLowerCase().replace(/\s+/g, "");
export const fixtureEmail = (name: string) => `${handleOf(name)}@gmail.com`;
