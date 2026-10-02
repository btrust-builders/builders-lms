import "server-only";
import { cache } from "react";
import { narrowed } from "@/lib/api/narrowed";
import { serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import { countryLabel } from "@/lib/data/countries";
import { shortDateLabel } from "@/lib/pathway-display";
import type { LearnerPage, LearnerRow } from "@/lib/types/learners";
import { LEARNER_PROGRESS_STATUSES } from "@/lib/validation/learner-options";
import type { LearnerPageResponse, LearnerResponse } from "@builders-lms/api-types";

/**
 * A pathway's roster, from `enrolments`.
 *
 * The figures are real now. The fixture's badge read "1,723 users" over seven
 * rows and the header claimed 625; both were literals with nothing behind
 * them. Seven enrolments means the badge reads "7 users" and the roster is one
 * page — a visible change from the comp, and the honest one.
 */

/**
 * `id` is the ENROLMENT id, not the user's.
 *
 * That is what the row checkboxes and the bulk remove carry, and it is why
 * removing a learner takes them off this pathway rather than deleting their
 * account.
 */
export function toLearnerRow(dto: LearnerResponse): LearnerRow {
  return {
    id: dto.id,
    name: dto.name,
    email: dto.email,
    countryCode: dto.countryCode,
    // No column, by design: the database stores the ISO code and the display
    // name is looked up, the same rule `users.country` follows.
    countryName: countryLabel(dto.countryCode),
    enrolledOn: shortDateLabel(dto.enrolledOn),
    progress: dto.progress,
    homegroup: dto.homegroup,
    status: narrowed(
      "enrolment",
      dto.id,
      "status",
      dto.status,
      LEARNER_PROGRESS_STATUSES,
      "on-track",
    ),
    githubHandle: dto.githubHandle,
    discordHandle: dto.discordHandle,
  };
}

/** One page of any roster — pathway, cohort or group; the backend shares the query. */
export function toLearnerPage(dto: LearnerPageResponse): LearnerPage {
  return {
    learners: dto.rows.map(toLearnerRow),
    total: dto.total,
    page: dto.page,
    totalPages: dto.totalPages,
  };
}

export const listPathwayLearners = cache(async function listPathwayLearners(
  slug: string,
  page: number,
): Promise<LearnerPage> {
  const token = await getAuthCookie();
  const dto = await serverFetch<LearnerPageResponse>(
    `/pathways/${encodeURIComponent(slug)}/learners?page=${page}`,
    { token },
  );
  return toLearnerPage(dto);
});

/**
 * The rows behind a CSV export, from any roster: `rosterPath` is the paged
 * route — `/pathways/{slug}/learners`, `/cohorts/{slug}/learners` — and the
 * export lives beside it.
 *
 * Refetched rather than reusing the page's rows: the action runs in its own
 * request, where React's `cache` is empty, and the alternative — shipping the
 * rows to the client and back — would put learner details through a round
 * trip and make the browser the source of truth for an export.
 */
export async function learnersForExport(
  rosterPath: string,
  ids: readonly string[],
): Promise<LearnerRow[]> {
  if (ids.length === 0) return [];
  const token = await getAuthCookie();
  // `/learners/export`, NOT the paged `/learners`: the paged route ignores
  // `?ids=` and answers with page 1, so an export of three selected learners
  // used to download the first ten on the roster — the exact truncation the
  // separate export route was built to prevent.
  const rows = await serverFetch<LearnerResponse[]>(
    `${rosterPath}/export?ids=${ids.map(encodeURIComponent).join(",")}`,
    { token },
  );
  return rows.map(toLearnerRow);
}
