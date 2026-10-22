import type { Cohort } from "@/lib/types/cohorts";
import type { GroupRow } from "@/lib/types/groups";

/**
 * Everything the faculty dashboard (Figma 13728:147419) renders except its
 * notices, as one document — shaped like the `GET /faculty/dashboard` the
 * backend does not have yet. Today `lib/mock/faculty.ts` fills it; the swap is
 * that function's body.
 *
 * The records are `Pick`s of the admin types they will be read from, so the
 * real endpoint needs no renaming mapper. Notices are deliberately not here:
 * they are a global, audience-scoped list (`NoticeList`), read on every
 * faculty page by the sidebar badge, not a dashboard figure.
 *
 * Scoped to the signed-in faculty member: "my cohorts" means `cohort_faculty`
 * rows for that user once the endpoint exists.
 */
export interface FacultyDashboard {
  /** Every cohort this faculty member teaches — the badges under the greeting. */
  cohorts: Pick<Cohort, "slug" | "title">[];
  /** The cohort the summary card is about. */
  featured: FacultyCohortSummary;
  reviewQueue: ReviewQueueItem[];
  homegroups: Pick<GroupRow, "slug" | "name" | "memberCount" | "members">[];
  leaderboard: LeaderboardEntry[];
}

export type FacultyCohortSummary = Pick<
  Cohort,
  "slug" | "title" | "pathwayTitle" | "startDate" | "endDate" | "status" | "capacityTotal" | "enrolled"
> & {
  /** Submissions awaiting this faculty member's review. */
  pendingReviews: number;
  /** Mean `enrolments.progress` across the cohort, 0-100. */
  averageProgress: number;
  /** Change in that mean over the last week, in points. */
  progressChange: number;
};

export interface ReviewQueueItem {
  id: string;
  title: string;
  learner: string;
  country: string;
  /** An ISO instant; the label is `relativeAge()`'s, so it ages. */
  submittedAt: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  /** Percent, 0-100. */
  score: number;
}
