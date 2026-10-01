import type { FacultyPerson } from "@/lib/types/faculty";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * Shapes for the Cohorts admin screens, written as the API responses they will
 * become. Kept out of lib/mock/cohorts.ts so the fixtures stay deletable in one
 * commit, matching lib/types/pathways.ts.
 *
 * A cohort is an intake of one pathway: a title, a window, a seat count and the
 * faculty running it. That is what the design draws and nothing more — the
 * roster and the KPI figures belong to the detail screen and are a separate
 * shape (`CohortDetail`, when that screen lands).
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
  /**
   * The pathway's title, denormalised onto the record when the cohort is
   * made — the shape a cohorts table will have, and the only place it can
   * come from: `pathwayLabel` resolves against the frozen `as const` in
   * `lib/data/pathways.ts`, which does not know the newer pathways.
   */
  pathwayTitle: string;
  /**
   * ISO yyyy-mm-dd, both of them. Three reasons, all load-bearing: it is the
   * format `<input type="date">` reads and writes; ISO dates compare
   * lexicographically, so deriving the status is a string compare with no
   * timezone in it; and it survives the RSC boundary as a plain string.
   */
  startDate: string;
  endDate: string;
  /** The right-hand number of "35/40", and the capacity bar's denominator. */
  capacityTotal: number;
  /** The left-hand number. */
  enrolled: number;
  faculty: FacultyPerson[];
  /** The detail header's pill-switch. */
  published: boolean;
  createdAt: string;
}

/**
 * What a list endpoint returns. It used to be the record plus a pathway-title
 * join; the title lives on the record now, so the two are the same shape. Kept
 * as a name so the card and header imports do not move.
 */
export type CohortRow = Cohort;

/** The five figure tiles on the detail screen, all of them. */
export interface CohortStats {
  totalLearners: number;
  /** The "out of 40" caption — the cohort's own capacity. */
  capacity: number;
  /** Percent. */
  completionRate: number;
  dropoutRisk: number;
  suspendedLearners: number;
}

/**
 * What the detail endpoint returns. Faculty and learner counts are NOT stored
 * alongside the arrays — a stored duplicate is how the pathway fixtures ended
 * up claiming one level on the index and another on the detail.
 */
export interface CohortDetail {
  cohort: CohortRow;
  stats: CohortStats;
  faculty: FacultyPerson[];
  /** The current page of the roster. */
  learners: LearnerRow[];
  learnerTotal: number;
  learnerPages: number;
}
