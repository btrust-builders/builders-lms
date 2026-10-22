import { isoToday, utc } from "@/lib/date";

/**
 * A cohort's display range. Its STATUS used to be derived here too; the
 * backend computes it now, over the database's today, so every reader agrees.
 */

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

/**
 * Which week of its run a cohort is in on `today`, 1-based — the faculty
 * card's "Current week: 5". Only meaningful for a live cohort; callers ask
 * `status` for that rather than re-deriving it here, because status is the
 * backend's call (see `Cohort.status`).
 *
 * Derived rather than stored for the same reason status is: a stored week is
 * wrong by Monday. Counted between UTC midnights, so it cannot slip a day in a
 * negative-offset zone.
 */
export function currentWeek(startDate: string, today: string = isoToday()) {
  const days = (utc(today).getTime() - utc(startDate).getTime()) / 86_400_000;
  return Math.floor(days / 7) + 1;
}
