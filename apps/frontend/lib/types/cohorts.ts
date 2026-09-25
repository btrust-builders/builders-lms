import type { FacultyPerson } from "@/lib/types/faculty";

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
 * What a list endpoint returns: the record plus the pathway join the grid
 * needs. The card takes one of these so it never imports the fixtures, and so a
 * real endpoint does one join rather than N+1 lookups.
 */
export interface CohortRow extends Cohort {
  pathwayTitle: string;
}
