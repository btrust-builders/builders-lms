import type { FacultyPerson } from "@/lib/types/faculty";
import type { LearnerPage } from "@/lib/types/learners";
import type { CohortStatus } from "@/lib/validation/cohort-options";

/**
 * Shapes for the Cohorts admin screens, mapped from `GET /cohorts` in
 * `lib/api/cohorts.ts`.
 *
 * A cohort is an intake of one pathway: a title, a window, a seat count and the
 * faculty running it. That is what the design draws and nothing more — the
 * roster and the remaining KPI figures belong to the detail screen, in
 * `CohortDetail`.
 */
export interface Cohort {
  id: string;
  /** URL segment for /admin/cohorts/[id]. */
  slug: string;
  /** "MB - Cohort 1" — the card's title row. */
  title: string;
  /**
   * References `Pathway.slug`, not the pathway's title. A title is not a key,
   * and renaming a pathway must not orphan its cohorts.
   */
  pathwaySlug: string;
  /** Joined from `pathways` by the backend. */
  pathwayTitle: string;
  /** ISO yyyy-mm-dd: calendar dates, not instants. */
  startDate: string;
  endDate: string;
  /**
   * Upcoming / live / completed — computed by the backend from the dates and
   * today, never stored, and never re-derived here.
   */
  status: CohortStatus;
  /** The right-hand number of "35/40", and the capacity bar's denominator. */
  capacityTotal: number;
  /** The left-hand number: enrolments pointing at this cohort, counted. */
  enrolled: number;
  faculty: FacultyPerson[];
  /** The detail header's pill-switch. */
  published: boolean;
  createdAt: string;
}

/**
 * The detail screen's figure tiles that the record does not already carry.
 * Total Learners, its "out of" caption and Faculty read `enrolled`,
 * `capacityTotal` and `faculty.length` off the `Cohort` — a second copy here
 * is how the pathway fixtures ended up claiming one figure on the index and
 * another on the detail.
 */
export interface CohortStats {
  /** Percent. */
  completionRate: number;
  dropoutRisk: number;
  suspendedLearners: number;
  /** Mean roster progress, percent. The faculty detail's tile; admin draws none. */
  averageProgress: number;
}

/** What the detail page renders: the cohort, its tiles, one page of its roster. */
export interface CohortDetail {
  cohort: Cohort;
  stats: CohortStats;
  roster: LearnerPage;
}

/** A cohort as another page names and links it — the profile's, a pathway's. */
export interface CohortRef {
  slug: string;
  title: string;
}
