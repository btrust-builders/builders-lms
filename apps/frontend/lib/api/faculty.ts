import "server-only";
import { cache } from "react";
import { nullOn404, serverFetch } from "@/lib/api-client";
import { toCohort, toCohortList, toCohortStats, type CohortList } from "@/lib/api/cohorts";
import { toLearnerPage } from "@/lib/api/learners";
import { getAuthCookie } from "@/lib/auth";
import type { CohortDetail } from "@/lib/types/cohorts";
import type { GroupRow } from "@/lib/types/groups";
import type { LearnerPage } from "@/lib/types/learners";
import type {
  CohortDetailResponse,
  CohortGroupResponse,
  CohortListResponse,
  LearnerPageResponse,
} from "@builders-lms/api-types";

/**
 * A faculty member's own cohorts, from `/faculty/…` — the admin responses,
 * scoped server-side to the cohorts the caller teaches (Active assignments
 * only), so they map through the admin mappers unchanged.
 *
 * A cohort that exists but is someone else's is a 404 there, like a missing
 * one; `nullOn404` makes both `null` here.
 */

const cohortPath = (slug: string, rest = "") =>
  `/faculty/cohorts/${encodeURIComponent(slug)}${rest}`;

export const listMyCohorts = cache(async function listMyCohorts(): Promise<CohortList> {
  const dto = await serverFetch<CohortListResponse>("/faculty/cohorts", {
    token: await getAuthCookie(),
  });
  return toCohortList(dto);
});

/**
 * The cohort and its tiles, without the roster — the detail page fetches the
 * roster only on its Roster tab, and the dashboard never does.
 */
export const getMyCohort = cache(async function getMyCohort(
  slug: string,
): Promise<Omit<CohortDetail, "roster"> | null> {
  const dto = await nullOn404(
    serverFetch<CohortDetailResponse>(cohortPath(slug), { token: await getAuthCookie() }),
  );
  return dto ? { cohort: toCohort(dto), stats: toCohortStats(dto) } : null;
});

/** One page of one of the caller's cohort rosters; the server clamps `page`. */
export const listMyCohortLearners = cache(async function listMyCohortLearners(
  slug: string,
  page: number,
): Promise<LearnerPage> {
  const dto = await serverFetch<LearnerPageResponse>(cohortPath(slug, `/learners?page=${page}`), {
    token: await getAuthCookie(),
  });
  return toLearnerPage(dto);
});

export const listMyCohortGroups = cache(async function listMyCohortGroups(
  slug: string,
): Promise<GroupRow[]> {
  return serverFetch<CohortGroupResponse[]>(cohortPath(slug, "/groups"), {
    token: await getAuthCookie(),
  });
});

/**
 * My Students: every learner across the caller's cohorts, or one cohort's.
 * `null` when `cohort` names a cohort that is not theirs.
 */
export const listMyStudents = cache(async function listMyStudents(
  cohort: string | undefined,
  page: number,
): Promise<LearnerPage | null> {
  const query = new URLSearchParams({ page: String(page) });
  if (cohort) query.set("cohort", cohort);
  const dto = await nullOn404(
    serverFetch<LearnerPageResponse>(`/faculty/students?${query}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toLearnerPage(dto) : null;
});
