import type { LearnerProgressStatus } from "@/lib/types/learners";

/**
 * Shapes for the Analytics screens, written as the API responses they will
 * become. Kept out of `lib/mock/analytics.ts` so the fixtures stay deletable in
 * one commit, matching `lib/types/cohorts.ts`.
 *
 * Everything here is a READ shape. The Analytics band draws no form, no modal
 * and no mutation, which is why there is no `NewX` type anywhere in this file
 * and no `lib/validation/analytics.ts` beside it.
 */

/**
 * One row of a labelled progress bar — Pathway Performance and Module
 * Completion both render a list of these.
 *
 * ONE number, no formatted twin. The suffix the cards print ("82%" vs "95%
 * completion") is a property of the card, not of the row, so it is a prop on
 * the component. A payload that carries a pre-formatted string is an endpoint
 * emitting English, and — worse — nothing would stop `value: "95% completion"`
 * sitting beside `percent: 59`, which is exactly the label-disagrees-with-bar
 * failure the separation was supposed to prevent.
 */
export interface MetricRow {
  key: string;
  label: string;
  /** 0-100. */
  percent: number;
}

/** One bucket of the Grade Distribution Portfolio. */
export interface GradeBucket {
  key: string;
  label: string;
  learners: number;
  /** Share of the graded population, 0-100 — derived, never stored. */
  percent: number;
}

/** One row of the At-Risk Learners card. */
export interface RiskLearner {
  id: string;
  name: string;
  pathway: string;
  /** 0-100, the learner's progress. */
  score: number;
  /**
   * The comp draws "High" on every row and no other value exists anywhere in
   * the band, so the scale has exactly one member until the designer defines
   * the rest.
   */
  severity: "high";
}

/**
 * One column of the engagement chart: two stacked series over a month.
 *
 * `month` is a `yyyy-mm` so it sorts lexicographically and carries no timezone,
 * the same reasoning `Cohort.startDate` and `Event.date` already use. The
 * three-letter axis label is derived, never stored.
 */
export interface EngagementMonth {
  month: string;
  live: number;
  selfPaced: number;
}

/**
 * One row of either learner table.
 *
 * The first four fields are the learner's own. The rest have NO field behind
 * them anywhere in the app — see `analyticsFor` — and are derived
 * deterministically so a screenshot repeats.
 */
export interface LearnerAnalyticsRow {
  id: string;
  name: string;
  email: string;
  /** 0-100. */
  progress: number;
  status: LearnerProgressStatus;
  /** null where the learner has made no progress, which the comp prints "-". */
  avgScore: number | null;
  /** ISO yyyy-mm-dd. The display form is derived, never stored. */
  lastActive: string;
  /** Live Cohort tab: lessons attended, and the module count behind "N of 3". */
  attendance: number;
  modulesCompleted: number;
  modulesTotal: number;
  /** Self-Paced tab. */
  checkInsCompleted: number;
  checkInsTotal: number;
}

/** A page of one of the learner tables. */
export interface LearnerAnalyticsPage {
  rows: LearnerAnalyticsRow[];
  /** The page actually served, already clamped. No paginated response omits
   *  this, and without it the caller clamps a second time with its own rule. */
  page: number;
  total: number;
  pages: number;
}

/** Everything the Program Overview tab renders. */
export interface ProgramOverview {
  totalEnrollments: number;
  liveLearners: number;
  selfPacedLearners: number;
  activeLearners: number;
  /** Mean progress across every learner, as a percent. */
  averageGrade: number;
  completedLearners: number;
  engagement: EngagementMonth[];
  pathwayPerformance: MetricRow[];
  gradeBuckets: GradeBucket[];
  atRisk: RiskLearner[];
}
