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

const DAY_MS = 86_400_000;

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
  const days = (utc(today).getTime() - utc(startDate).getTime()) / DAY_MS;
  return Math.floor(days / 7) + 1;
}

/** How many weeks a cohort's run spans, a part week counting as one; at least 1. */
export function weekCount(startDate: string, endDate: string) {
  const days = (utc(endDate).getTime() - utc(startDate).getTime()) / DAY_MS + 1;
  return Math.max(1, Math.ceil(days / 7));
}

/** How much of the run has elapsed on `today`, 0-100. */
export function elapsedPercent(startDate: string, endDate: string, today: string = isoToday()) {
  if (today <= startDate) return 0;
  if (today >= endDate) return 100;
  const span = utc(endDate).getTime() - utc(startDate).getTime();
  return Math.round(((utc(today).getTime() - utc(startDate).getTime()) / span) * 100);
}

/** "Jul 1" — a cohort date on its own, as the faculty index's "Next opens". */
export const monthDayLabel = (iso: string) => MONTH_DAY.format(utc(iso));

/** Seats still open, never negative (an over-full cohort is "Full", not "-2"). */
export const openSeats = (capacity: number, enrolled: number) => Math.max(0, capacity - enrolled);

/** The Average Progress tile's caption, on the dashboard and the cohort page alike. */
export const AVERAGE_PROGRESS_CAPTION = "Across the roster";
