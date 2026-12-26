import "server-only";
import { cache } from "react";
import { nullOn404, serverFetch } from "@/lib/api-client";
import { toProgramOverview } from "@/lib/api/analytics";
import { toCohort, toCohortList, toCohortStats, type CohortList } from "@/lib/api/cohorts";
import { toLearnerPage, toLearnerRow } from "@/lib/api/learners";
import {
  toPastSessionPage,
  toSessionDetail,
  toSessionsOverview,
  toUpcomingSessions,
} from "@/lib/api/live-sessions";
import { toFacultyPerson } from "@/lib/api/overview";
import { toPathway, toPathwayWithCounts, type PathwayWithCounts } from "@/lib/api/pathways";
import {
  toSubmissionDetail,
  toSubmissionPage,
  toSubmissionsOverview,
} from "@/lib/api/submissions";
import { shortDateLabel } from "@/lib/pathway-display";
import { submissionParams } from "@/lib/submission-display";
import { getAuthCookie } from "@/lib/auth";
import type { ProgramOverview } from "@/lib/types/analytics";
import type { CohortDetail, CohortRef } from "@/lib/types/cohorts";
import type { FacultyPerson } from "@/lib/types/faculty";
import type { GroupRow } from "@/lib/types/groups";
import type { LearnerPage, StudentProfile } from "@/lib/types/learners";
import type {
  LiveSessionDetail,
  LiveSessionsOverview,
  PastSessionPage,
  UpcomingSessions,
} from "@/lib/types/live-sessions";
import type { MyPathway } from "@/lib/types/pathways";
import type {
  SubmissionDetail,
  SubmissionQueuePage,
  SubmissionsOverview,
} from "@/lib/types/submissions";
import type { SubmissionStatus } from "@/lib/validation/submission-options";
import type {
  AnalyticsOverviewResponse,
  CohortAttendanceResponse,
  CohortDetailResponse,
  CohortGroupResponse,
  CohortListResponse,
  LearnerPageResponse,
  LiveSessionDetailResponse,
  LiveSessionPageResponse,
  LiveSessionsOverviewResponse,
  SchedulingOptionsResponse,
  UpcomingSessionsResponse,
  MyPathwayDetailResponse,
  MyPathwayListResponse,
  StudentProfileResponse,
  SubmissionDetailResponse,
  SubmissionPageResponse,
  SubmissionsOverviewResponse,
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
 * My Students: every learner across the caller's cohorts, or one cohort's,
 * and/or those on one pathway (its Roster tab), or only those in no homegroup
 * (`unassigned`). `null` when the filter leaves
 * none of the caller's cohorts — someone else's, or not on that pathway.
 */
export const listMyStudents = cache(async function listMyStudents(
  cohort: string | undefined,
  page: number,
  pathway?: string,
  unassigned = false,
): Promise<LearnerPage | null> {
  const query = new URLSearchParams({ page: String(page) });
  if (cohort) query.set("cohort", cohort);
  if (pathway) query.set("pathway", pathway);
  if (unassigned) query.set("unassigned", "true");
  const dto = await nullOn404(
    serverFetch<LearnerPageResponse>(`/faculty/students?${query}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toLearnerPage(dto) : null;
});

/**
 * `listMyStudents` with the rule My Students and a pathway's Roster share: a
 * `cohort` that is not one of the caller's (the API's 404) falls back to all
 * of them rather than a 404 page — only that fallback costs a second request.
 * `cohort` is what was applied; `roster` is `undefined` when the read failed.
 * The narrowing filters are named here; `listMyStudents` stays positional, as
 * `cache` keys on argument identity.
 */
export async function listMyStudentsOrAll(
  cohort: string | undefined,
  page: number,
  { pathway, unassigned = false }: { pathway?: string; unassigned?: boolean } = {},
): Promise<{ cohort?: string; roster?: LearnerPage }> {
  const narrowed = await listMyStudents(cohort, page, pathway, unassigned).catch(() => undefined);
  if (narrowed !== null || !cohort) return { cohort, roster: narrowed ?? undefined };
  const all = await listMyStudents(undefined, page, pathway, unassigned).catch(() => undefined);
  return { roster: all ?? undefined };
}

/**
 * The Analytics overview over the caller's cohorts' enrolments, narrowed by
 * `cohort` and `group` (slugs). `null` when either is not theirs — a group
 * outside the chosen cohort included. Throws `ApiError` otherwise.
 */
export const getMyAnalytics = cache(async function getMyAnalytics(
  cohort?: string,
  group?: string,
): Promise<ProgramOverview | null> {
  const params = new URLSearchParams();
  if (cohort) params.set("cohort", cohort);
  if (group) params.set("group", group);
  const qs = params.toString();
  const dto = await nullOn404(
    serverFetch<AnalyticsOverviewResponse>(
      qs ? `/faculty/analytics/overview?${qs}` : "/faculty/analytics/overview",
      { token: await getAuthCookie() },
    ),
  );
  return dto ? toProgramOverview(dto) : null;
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

/** The pathways the caller's cohorts run, with their pathway-wide figures. */
export const listMyPathways = cache(async function listMyPathways(): Promise<MyPathway[]> {
  const dto = await serverFetch<MyPathwayListResponse>("/faculty/pathways", {
    token: await getAuthCookie(),
  });
  // The pathway's own fields are narrowed through `toPathway`; only the
  // figures sit beside it, so no un-narrowed `status` or `modes` leaks out.
  return dto.pathways.map(
    ({
      learners,
      completed,
      completionRate,
      weeksTotal,
      weeksPublished,
      lectures,
      cohorts,
      ...p
    }) => ({
      pathway: toPathway(p),
      learners,
      completed,
      completionRate,
      weeksTotal,
      weeksPublished,
      lectures,
      cohorts,
    }),
  );
});

/** One of the caller's pathways, as the admin detail plus their cohorts and teaching team. */
export interface MyPathwayDetail extends PathwayWithCounts {
  cohorts: CohortRef[];
  faculty: FacultyPerson[];
}

/** `null` when the pathway is not one of the caller's cohorts' (or does not exist). */
export const getMyPathway = cache(async function getMyPathway(
  slug: string,
): Promise<MyPathwayDetail | null> {
  const dto = await nullOn404(
    serverFetch<MyPathwayDetailResponse>(`/faculty/pathways/${encodeURIComponent(slug)}`, {
      token: await getAuthCookie(),
    }),
  );
  if (!dto) return null;
  return {
    ...toPathwayWithCounts(dto),
    cohorts: dto.cohorts,
    faculty: dto.faculty.map((f) => toFacultyPerson(f, "cohort-faculty")),
  };
});

/**
 * The Submissions tiles and the five oldest pending submissions, over the
 * caller's cohorts or one of them — the list page, the dashboard (whose
 * cohort card takes its cohort's figures from `byCohort`) and a cohort's
 * Submissions tab all read this. `null` when `cohort` is not one of the
 * caller's (the API's 404).
 */
export const getMySubmissionsOverview = cache(async function getMySubmissionsOverview(
  cohort?: string,
): Promise<SubmissionsOverview | null> {
  const qs = cohort ? `?${new URLSearchParams({ cohort })}` : "";
  const dto = await nullOn404(
    serverFetch<SubmissionsOverviewResponse>(`/faculty/submissions/overview${qs}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toSubmissionsOverview(dto) : null;
});

/**
 * One page of the Submission Queue. `null` when `cohort` is not one of the
 * caller's (the API's 404) — the page checks it against `listMyCohorts` first,
 * so that is a stale list. An `enrolment` outside their cohorts is no error:
 * it matches no rows, and the page's `learner` is `null`. The caller narrows
 * `status` and checks `enrolment` is a UUID first: either malformed is the
 * API's 400.
 *
 * Positional for `cache`, which keys on argument identity — an object would
 * miss every time.
 */
export const listMySubmissions = cache(async function listMySubmissions(
  cohort: string | undefined,
  status: SubmissionStatus | undefined,
  q: string | undefined,
  enrolment: string | undefined,
  page: number,
): Promise<SubmissionQueuePage | null> {
  const qs = submissionParams({ cohort, status, q, enrolment, page }).toString();
  const dto = await nullOn404(
    serverFetch<SubmissionPageResponse>(`/faculty/submissions${qs ? `?${qs}` : ""}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toSubmissionPage(dto) : null;
});

/**
 * One submission for Review Submission; `null` when it is not in one of the
 * caller's cohorts (the API's 404, the same as a missing id).
 */
export const getMySubmission = cache(async function getMySubmission(
  id: string,
): Promise<SubmissionDetail | null> {
  const dto = await nullOn404(
    serverFetch<SubmissionDetailResponse>(`/faculty/submissions/${encodeURIComponent(id)}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toSubmissionDetail(dto) : null;
});

/**
 * The Live Sessions index's figures over the caller's cohorts: upcoming
 * sessions, Attendance by Week (with its cohort's homegroups) and the next
 * session's checklist.
 */
export const getMySessionsOverview = cache(
  async function getMySessionsOverview(): Promise<LiveSessionsOverview> {
    const dto = await serverFetch<LiveSessionsOverviewResponse>("/faculty/sessions/overview", {
      token: await getAuthCookie(),
    });
    return toSessionsOverview(dto);
  },
);

/**
 * One of the caller's cohorts' upcoming sessions — its Scheduled Sessions tab.
 * A cohort that is not theirs is the API's 404 (the page has already 404'd).
 */
export const getMyCohortSessions = cache(async function getMyCohortSessions(
  slug: string,
): Promise<UpcomingSessions> {
  const dto = await serverFetch<UpcomingSessionsResponse>(cohortPath(slug, "/sessions"), {
    token: await getAuthCookie(),
  });
  return toUpcomingSessions(dto);
});

/**
 * What Schedule Live Session chooses among in one of the caller's cohorts:
 * every learner with their homegroup, the Active faculty and the homegroups.
 * `null` for a cohort that is not theirs.
 */
export async function getMyCohortScheduling(
  slug: string,
): Promise<SchedulingOptionsResponse | null> {
  return nullOn404(
    serverFetch<SchedulingOptionsResponse>(cohortPath(slug, "/scheduling"), {
      token: await getAuthCookie(),
    }),
  );
}

/** One page of Past Sessions across the caller's cohorts, newest first; the server clamps `page`. */
export const listMyPastSessions = cache(async function listMyPastSessions(
  page: number,
): Promise<PastSessionPage> {
  const qs = page > 1 ? `?page=${page}` : "";
  const dto = await serverFetch<LiveSessionPageResponse>(`/faculty/sessions${qs}`, {
    token: await getAuthCookie(),
  });
  return toPastSessionPage(dto);
});

/**
 * One of the caller's cohorts' Attendance tile — its most recent register,
 * `latest: null` before any. Read on every tab of the cohort page; a cohort
 * that is not theirs is the API's 404 (the page has already 404'd on it).
 */
export const getMyCohortAttendance = cache(async function getMyCohortAttendance(
  slug: string,
): Promise<CohortAttendanceResponse> {
  return serverFetch<CohortAttendanceResponse>(cohortPath(slug, "/attendance"), {
    token: await getAuthCookie(),
  });
});

/**
 * One session for Live Session Details; `null` when it is not in one of the
 * caller's cohorts (the API's 404, the same as a missing id).
 */
export const getMySession = cache(async function getMySession(
  id: string,
): Promise<LiveSessionDetail | null> {
  const dto = await nullOn404(
    serverFetch<LiveSessionDetailResponse>(`/faculty/sessions/${encodeURIComponent(id)}`, {
      token: await getAuthCookie(),
    }),
  );
  return dto ? toSessionDetail(dto) : null;
});
