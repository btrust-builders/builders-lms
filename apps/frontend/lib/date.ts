/**
 * The date primitives every display module builds on. No feature vocabulary,
 * no fixtures, no zod — importable from a client component.
 *
 * THE UTC RULE, stated once so the next module does not have to re-derive it:
 * every stored date in this app is a `yyyy-mm-dd` string, and
 * `new Date("2026-05-06")` is parsed as UTC midnight. Formatting that instant
 * in any negative-offset zone prints the PREVIOUS day — a cohort starting
 * "May 6" reads "May 5", and an event on the 18th reads "Friday 17 July", for
 * every user west of Greenwich. So: build instants with `utc()`, and pin every
 * `Intl.DateTimeFormat` to `timeZone: "UTC"`.
 *
 * Hoist those formatters too. Resolving locale and options is the expensive
 * half of `Intl`, and a month grid would otherwise build one per cell.
 *
 * This module exists because `lib/cohort-display.ts` was becoming the de-facto
 * date-utils module by accretion: the events feature had to import `isoToday`
 * from it, which said "events depend on cohorts" when they only depend on
 * "what day is it".
 */

/** Today as yyyy-mm-dd, in UTC, so it compares against the stored dates. */
export const isoToday = () => new Date().toISOString().slice(0, 10);

/** A `yyyy-mm-dd` as the UTC-midnight instant a UTC-pinned formatter wants. */
export const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** Prev/next month, as yyyy-mm. */
export function shiftMonth(ym: string, by: number) {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/**
 * "16:00" or "16:00:00" -> `{ time: "4:00", meridiem: "PM" }`. Pure string
 * work; no Date, so no timezone.
 *
 * The 12-hour split, once. Events print "4:00PM" and the pathway overview
 * prints "4:00-5:00 PM" with the meridiem collapsed, so the two FORMATS stay
 * with their screens — but noon and midnight (both display as 12) are an edge
 * case to get right in one place, not two.
 */
export function clock12(hhmm: string): { time: string; meridiem: "AM" | "PM" } {
  const [h, m] = hhmm.split(":").map(Number);
  return {
    time: `${h % 12 || 12}:${String(m).padStart(2, "0")}`,
    meridiem: h < 12 ? "AM" : "PM",
  };
}
