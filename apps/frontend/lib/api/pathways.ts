import "server-only";
import { cache } from "react";
import { serverFetch } from "@/lib/api-client";
import logger from "@/lib/logger";
import { getAuthCookie } from "@/lib/auth";
import type { Pathway } from "@/lib/types/pathways";
import {
  ENGAGEMENT_MODES,
  oneOf,
  PATHWAY_LEVELS,
  PATHWAY_STATUSES,
} from "@/lib/validation/pathway-options";
import type { PathwayResponse } from "@builders-lms/api-types";

/**
 * The pathway list, from the backend.
 *
 * `lib/api/` rather than `lib/data/pathways.ts`: that module is imported by a
 * client component, so `import "server-only"` there is a build error. The name
 * slots beside `lib/data`, `lib/types` and `lib/validation`, which is already
 * how this repo splits one noun across concerns — and it is where the other
 * `lib/mock/*` modules go as they become real.
 */

/**
 * `oneOf`, but it says something when it falls back.
 *
 * The CHECK constraints make an out-of-set value impossible today, so the
 * fallback can only fire when the database and the TS vocabulary have drifted
 * — and both fallbacks are legitimate values, so without this the grid would
 * render every `Expert` pathway as "All Levels" and look entirely correct.
 * Logged rather than thrown: the page's whole error strategy is that one bad
 * field must not blank the grid.
 */
function narrowed<T extends string>(
  slug: string,
  field: string,
  value: string,
  allowed: readonly T[],
  fallback: T,
): T {
  const narrow = oneOf(value, allowed, fallback);
  if (narrow !== value) {
    logger.warn({ slug, field, value }, "pathway field outside the known vocabulary");
  }
  return narrow;
}

/**
 * The wire carries `level`, `status` and `modes` as plain strings: the backend
 * constrains them with CHECK constraints, the way it does `roles`, and ts-rs
 * cannot express that as a union. Narrowed once, here, so no screen ever
 * indexes `STATUS_TONE` or `LEVEL_TONE` with a string Postgres could widen
 * under it.
 */
export function toPathway(dto: PathwayResponse): Pathway {
  return {
    // The slug IS the primary key. `Pathway.id` is a fixture artifact — the
    // fixtures' `option()` helper sets `id: slug` — kept only so the existing
    // `/admin/pathways/${id}` links and React keys do not move. Delete the
    // field once the detail page stops reading fixtures.
    id: dto.slug,
    slug: dto.slug,
    title: dto.title,
    description: dto.description,
    level: narrowed(dto.slug, "level", dto.level, PATHWAY_LEVELS, "All Levels"),
    status: narrowed(dto.slug, "status", dto.status, PATHWAY_STATUSES, "Draft"),
    weeks: dto.weeks,
    // Filtered this way round rather than `dto.modes.filter(...)`: the source
    // array is already typed, so there is no cast and no type predicate — and
    // it canonicalises order and drops duplicates, matching what
    // `create_pathway` does server-side. The CHECK is `<@`, which permits
    // both.
    modes: ENGAGEMENT_MODES.filter((mode) => dto.modes.includes(mode)),
    coverUrl: dto.coverUrl,
  };
}

/**
 * Admin-gated server-side: the endpoint takes an `AdminUser`, so a student's
 * token gets a 403 regardless of what the frontend does.
 *
 * Wrapped in React's `cache` for the same reason `requireUser` is — the badge
 * and the grid are one call today, but a second reader must not cost a second
 * round trip.
 *
 * Throws `ApiError`; the caller decides. See the page for why it does not
 * redirect.
 */
export const listPathways = cache(async function listPathways(): Promise<Pathway[]> {
  const token = await getAuthCookie();
  const list = await serverFetch<PathwayResponse[]>("/pathways", { token });
  return list.map(toPathway);
});
