import "server-only";
import { cache } from "react";
import { nullOn404, serverFetch } from "@/lib/api-client";
import { narrowed } from "@/lib/api/narrowed";
import { toLearnerPage } from "@/lib/api/learners";
import { toFacultyPerson } from "@/lib/api/overview";
import { getAuthCookie } from "@/lib/auth";
import type { Cohort, CohortDetail, CohortStats } from "@/lib/types/cohorts";
import { COHORT_STATUSES } from "@/lib/validation/cohort-options";
import type {
  CohortDetailResponse,
  CohortListResponse,
  CohortResponse,
  LearnerPageResponse,
  PersonOptionResponse,
} from "@builders-lms/api-types";

/**
 * Cohorts, from the backend.
 *
 * `status` (upcoming / live / completed) and `enrolled` arrive computed — the
 * backend owns both, over today's date and the enrolments pointing at the
 * cohort. They are narrowed here, not re-derived.
 */

const path = (slug: string, rest = "") => `/cohorts/${encodeURIComponent(slug)}${rest}`;

export function toCohort(dto: CohortResponse): Cohort {
  return {
    id: dto.id,
    slug: dto.slug,
    title: dto.title,
    pathwaySlug: dto.pathwaySlug,
    pathwayTitle: dto.pathwayTitle,
    startDate: dto.startDate,
    endDate: dto.endDate,
    status: narrowed("cohort", dto.slug, "status", dto.status, COHORT_STATUSES, "upcoming"),
    capacityTotal: dto.capacity,
    enrolled: dto.enrolled,
    published: dto.published,
    createdAt: dto.createdAt,
    // `id` is the ASSIGNMENT id: what the faculty card's Delete removes.
    faculty: dto.faculty.map((f) => toFacultyPerson(f, "cohort-faculty")),
  };
}

export interface CohortList {
  cohorts: Cohort[];
  counts: { cohorts: number; pathways: number; live: number };
}

/** Shared with the faculty reader, which receives the same response scoped to its cohorts. */
export function toCohortList(dto: CohortListResponse): CohortList {
  return {
    cohorts: dto.cohorts.map(toCohort),
    counts: { cohorts: dto.cohorts.length, pathways: dto.pathways, live: dto.live },
  };
}

export function toCohortStats(dto: CohortDetailResponse): CohortStats {
  return {
    completionRate: dto.completionRate,
    dropoutRisk: dto.dropoutRisk,
    suspendedLearners: dto.suspended,
    averageProgress: dto.averageProgress,
  };
}

/** Shared with the faculty reader, as `toCohortList` is. */
export function toCohortDetail(dto: CohortDetailResponse, roster: LearnerPageResponse): CohortDetail {
  return { cohort: toCohort(dto), stats: toCohortStats(dto), roster: toLearnerPage(roster) };
}

/**
 * The grid, and the counts the cohorts badge, the dashboard, the users page
 * and Quick Links all show — one call, React-`cache`d, so a page rendering
 * two of those readers pays once.
 */
export const listCohorts = cache(async function listCohorts(): Promise<CohortList> {
  const dto = await serverFetch<CohortListResponse>("/cohorts", { token: await getAuthCookie() });
  return toCohortList(dto);
});

/**
 * The detail page: the cohort (header, faculty), the stat tiles the record
 * does not already carry, and one page of the roster.
 *
 * Only a 404 becomes `null` — a 500 must not render a confident "no such
 * cohort". The two requests are independent and run together; the server
 * clamps the page and echoes it.
 */
export const getCohortDetail = cache(async function getCohortDetail(
  slug: string,
  page: number,
): Promise<CohortDetail | null> {
  const token = await getAuthCookie();
  const both = await nullOn404(
    Promise.all([
      serverFetch<CohortDetailResponse>(path(slug), { token }),
      serverFetch<LearnerPageResponse>(path(slug, `/learners?page=${page}`), { token }),
    ]),
  );
  if (!both) return null;
  return toCohortDetail(...both);
});

/** Everyone in a cohort, for the Create Group learner picker. */
export async function cohortLearnerOptions(slug: string) {
  return serverFetch<PersonOptionResponse[]>(path(slug, "/learner-options"), {
    token: await getAuthCookie(),
  });
}

/** Every faculty member, for the Create Cohort faculty picker. */
export const listFacultyOptions = cache(async function listFacultyOptions() {
  return serverFetch<PersonOptionResponse[]>("/faculty", { token: await getAuthCookie() });
});
