import type { BadgeTone } from "@/components/ui/badge";

/**
 * Cohort constants: the status vocabulary and the Create Cohort bounds.
 *
 * NOTHING HERE MAY IMPORT ZOD — same rule, same reason as
 * `lib/validation/pathway-options.ts`. The capacity stepper is a client
 * component and it needs the bounds; routing that through the schema module
 * would put ~63 kB gzip of zod on every route that renders the modal.
 * `lib/validation/cohorts.ts` is the half with the schemas.
 */

/**
 * Derived from the dates by the backend (`cohort_rows`), never stored, and
 * narrowed against this list in `lib/api/cohorts.ts`.
 *
 * The comp draws only Live and Upcoming, but `today > endDate` is a third
 * interval that arrives on its own the moment a cohort ends, so it needs a
 * label. Recorded as a deviation; raised with the designer.
 */
export const COHORT_STATUSES = ["upcoming", "live", "completed"] as const;
export type CohortStatus = (typeof COHORT_STATUSES)[number];

export const COHORT_STATUS_LABELS: Record<CohortStatus, string> = {
  upcoming: "Upcoming",
  live: "Live",
  completed: "Completed",
};

/** `blue` is the comp's secondary-tinted pill; `green` its Live pill. */
export const COHORT_STATUS_TONES: Record<CohortStatus, BadgeTone> = {
  upcoming: "blue",
  live: "green",
  completed: "gray",
};

/** Ours, not the comp's — it only ever shows a capacity of 1. */
export const MIN_CAPACITY = 1;
export const MAX_CAPACITY = 500;

export const MAX_COHORT_TITLE_CHARS = 80;
export const MAX_FACULTY_PER_COHORT = 10;

