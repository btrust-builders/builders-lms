import "server-only";
import { cache } from "react";
import { nullOn404, serverFetch } from "@/lib/api-client";
import { toCohort, toCohortList, toCohortStats, type CohortList } from "@/lib/api/cohorts";
import { toLearnerPage, toLearnerRow } from "@/lib/api/learners";
import { toFacultyPerson } from "@/lib/api/overview";
import { shortDateLabel } from "@/lib/pathway-display";
import { getAuthCookie } from "@/lib/auth";
import type { CohortDetail } from "@/lib/types/cohorts";
import type { GroupRow } from "@/lib/types/groups";
import type { LearnerPage, StudentProfile } from "@/lib/types/learners";
import type {
  CohortDetailResponse,
  CohortGroupResponse,
  CohortListResponse,
  LearnerPageResponse,
  StudentProfileResponse,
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

/**
 * One of the caller's learners' enrolments, for the Student profile; `null`
 * when it is not one of theirs (the API's 404, the same as a missing id). The
 * learner row and the homegroup members map through the roster's own mapper,
 * and the faculty through the cohort's, so nothing here re-derives a shape.
 */
export const getMyStudent = cache(async function getMyStudent(
  enrolmentId: string,
): Promise<StudentProfile | null> {
  const dto = await nullOn404(
    serverFetch<StudentProfileResponse>(`/faculty/students/${encodeURIComponent(enrolmentId)}`, {
      token: await getAuthCookie(),
    }),
  );
  if (!dto) return null;
  return {
    learner: toLearnerRow(dto.learner),
    mode: dto.learner.mode,
    timezone: dto.timezone,
    joinedOn: shortDateLabel(dto.joinedOn),
    pathwayTitle: dto.pathwayTitle,
    cohort: dto.cohort,
    faculty: dto.faculty.map((f) => toFacultyPerson(f, "cohort-faculty")),
    canFlag: dto.canFlag,
    group: dto.group && { ...dto.group, members: dto.group.members.map(toLearnerRow) },
    flags: dto.flags,
  };
});
