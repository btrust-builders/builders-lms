import "server-only";
import { cache } from "react";
import { ApiError, serverFetch } from "@/lib/api-client";
import { narrowed } from "@/lib/api/narrowed";
import { getAuthCookie } from "@/lib/auth";
import type { ModeStats, Pathway } from "@/lib/types/pathways";
import {
  ENGAGEMENT_MODES,
  PATHWAY_LEVELS,
  PATHWAY_STATUSES,
  type EngagementMode,
} from "@/lib/validation/pathway-options";
import type {
  ModeStatsResponse,
  PathwayDetailResponse,
  PathwayResponse,
} from "@builders-lms/api-types";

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
    level: narrowed("pathway", dto.slug, "level", dto.level, PATHWAY_LEVELS, "All Levels"),
    status: narrowed("pathway", dto.slug, "status", dto.status, PATHWAY_STATUSES, "Draft"),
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

/** A pathway plus every figure its detail page renders, all from real rows. */
export interface PathwayWithCounts {
  pathway: Pathway;
  totalLearners: number;
  liveCohortLearners: number;
  selfPacedLearners: number;
  completionRate: number;
  /** One per mode the pathway offers, zero-filled by the backend. */
  statsByMode: ModeStatsResponse[];
}

/**
 * The three alert tiles for one mode.
 *
 * The backend sends a row for every mode the pathway offers, so this is a
 * lookup. The fallback is only for type totality — the page resolves `mode`
 * against `pathway.modes` before asking.
 */
export function modeStatsOf(detail: PathwayWithCounts, mode: EngagementMode): ModeStats {
  return (
    detail.statsByMode.find((stats) => stats.mode === mode) ?? {
      dropoutRisk: 0,
      avgCompletionDays: null,
      graduated: 0,
    }
  );
}

/**
 * One pathway, for the detail page.
 *
 * Only a 404 becomes `null`. A 500 or a timeout means the API is unwell, not
 * that the pathway is missing, and letting those reach `notFound()` would
 * render a confident "this pathway does not exist" over an outage.
 */
export const getPathway = cache(async function getPathway(
  slug: string,
): Promise<PathwayWithCounts | null> {
  const token = await getAuthCookie();
  try {
    const dto = await serverFetch<PathwayDetailResponse>(
      `/pathways/${encodeURIComponent(slug)}`,
      { token },
    );
    return {
      pathway: toPathway(dto),
      totalLearners: dto.totalLearners,
      liveCohortLearners: dto.liveCohortLearners,
      selfPacedLearners: dto.selfPacedLearners,
      completionRate: dto.completionRate,
      statsByMode: dto.statsByMode,
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
});
