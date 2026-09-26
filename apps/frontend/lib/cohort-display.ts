import { isoToday, utc } from "@/lib/date";
import type { Cohort } from "@/lib/types/cohorts";
import type { CohortStatus } from "@/lib/validation/cohort-options";

/**
 * The two values a cohort's dates imply: its status and its display range.
 *
 * Separate from the type and from the fixtures because both are pure functions
 * of two ISO strings, and because a client component renders them.
 */

/**
 * Derived, not stored. A stored status would have no writer — the Create
 * Cohort modal does not collect one, no action sets one, and there is no
 * scheduler — so it would sit at whatever it was seeded with while the dates
 * said otherwise.
 *
 * ISO dates compare lexicographically, which is the whole reason the type
 * stores strings rather than `Date`s: no parsing, no timezone.
 */
export function cohortStatus(
  cohort: Pick<Cohort, "startDate" | "endDate">,
  today = isoToday(),
): CohortStatus {
  if (today < cohort.startDate) return "upcoming";
  if (today > cohort.endDate) return "completed";
  return "live";
}

/** Hoisted and UTC-pinned — see the rule in `lib/date.ts`. */
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const yearOf = (iso: string) => iso.slice(0, 4);

/**
 * "May 6 - Aug 6, 2026", as the card draws it: the year once, at the end.
 * A range that straddles new year prints both, because one year would be wrong.
 */
export function dateRangeLabel(startDate: string, endDate: string) {
  const start = MONTH_DAY.format(utc(startDate));
  const end = MONTH_DAY.format(utc(endDate));
  const startYear = yearOf(startDate);
  const endYear = yearOf(endDate);
  return startYear === endYear
    ? `${start} - ${end}, ${endYear}`
    : `${start}, ${startYear} - ${end}, ${endYear}`;
}
