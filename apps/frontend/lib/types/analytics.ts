/**
 * Shapes for the Analytics screens, mapped from `/analytics/*` in
 * `lib/api/analytics.ts`.
 *
 * Everything here is a READ shape. The Analytics band draws no form, no modal
 * and no mutation, which is why there is no `NewX` type anywhere in this file
 * and no `lib/validation/analytics.ts` beside it.
 *
 * Progress stands in for a grade throughout: no grades are recorded anywhere.
 */

/**
 * One row of a labelled progress bar — Pathway Performance renders a list of
 * these. ONE number, no formatted twin: the "%" is the card's, so a label
 * cannot disagree with its bar.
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

/** An enrolment flagged at risk or behind. */
export interface RiskLearner {
  /** The enrolment id: a person on two pathways is two rows. */
  id: string;
  name: string;
  pathwayTitle: string;
  /** 0-100. */
  progress: number;
}

/** Enrolments started in one month, by mode. `month` is `yyyy-mm`. */
export interface EnrolmentMonth {
  month: string;
  live: number;
  selfPaced: number;
}

/** The Overview tab. Counts; the shares are derived where they are drawn. */
export interface ProgramOverview {
  totalEnrolments: number;
  liveLearners: number;
  selfPacedLearners: number;
  activeLearners: number;
  completedLearners: number;
  /** Mean progress, as a percent. */
  averageProgress: number;
  gradeBuckets: GradeBucket[];
  /** Every flagged enrolment — the badge. */
  atRiskTotal: number;
  /** The lowest-progress few — the list. */
  atRisk: RiskLearner[];
  pathwayProgress: MetricRow[];
  /** Twelve months, oldest first. */
  enrolmentsByMonth: EnrolmentMonth[];
}

/** One engagement mode's tab figures. */
export interface ModeStats {
  size: number;
  /** Not suspended. */
  active: number;
  averageProgress: number;
  /** At risk or behind. */
  atRisk: number;
}
