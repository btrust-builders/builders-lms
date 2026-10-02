import { utc } from "@/lib/date";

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
