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

const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

/** "2026-06-24" -> "Jun" — an analytics axis tick, an event's date tile. */
export const shortMonth = (iso: string) => MONTH_SHORT.format(utc(iso));

/** "12 Jun" — a notice's age past a week, a submission's day, a due date. */
export const DAY_MONTH = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "09:14" — the time half of an instant that names its zone ("…, 09:14 UTC"). */
export const TIME_24H = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "UTC",
});

/**
 * The time from `iso` to `now` in its largest whole unit — 45 minutes, 5
 * hours, 4 days — never negative (a future instant, or an unparseable one, is
 * 0 minutes). The one bucketing behind `relativeAge`'s "2 days ago" and the
 * Pending tile's "Oldest waiting 4 days"; each words it its own way.
 */
export function elapsed(
  iso: string,
  now: Date,
): { count: number; unit: "minute" | "hour" | "day" } {
  const ms = now.getTime() - new Date(iso).getTime();
  const minutes = Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 60_000)) : 0;
  if (minutes < 60) return { count: minutes, unit: "minute" };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { count: hours, unit: "hour" };
  return { count: Math.floor(hours / 24), unit: "day" };
}

/**
 * The time from `fromIso` to `to`, worded: "under a minute", "45 minutes",
 * "5 hours", "4 days" — never "0 minutes". The Pending tile's "Oldest waiting
 * 4 days" (to = now) and a session's "Starts in 2 days" (from = now) both say
 * it this way. Pluralised here rather than with `plural`
 * (`lib/analytics-display.ts` imports this module).
 */
export function durationLabel(fromIso: string, to: Date) {
  const { count, unit } = elapsed(fromIso, to);
  if (count === 0 && unit === "minute") return "under a minute";
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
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

/** `timeZone`'s offset from UTC at `instant`, in ms (east positive). */
function zoneOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const wall = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
  return wall - Math.floor(instant / 1000) * 1000;
}

/**
 * The instant a wall-clock `date` (yyyy-mm-dd) and `time` (HH:mm) in IANA
 * `timeZone` name — the same one Postgres's `(date + time) AT TIME ZONE tz`
 * stores: an hour that happens twice (a DST fall-back) is its later
 * occurrence, an hour that never happens (spring-forward) takes the offset in
 * force before the change. Falls back to reading it as UTC for a zone the
 * browser does not know.
 */
export function zonedInstant(date: string, time: string, timeZone: string): string {
  const wall = Date.parse(`${date}T${time.slice(0, 5)}:00Z`);
  // The real instant lies within 14 h of `wall` read as UTC (offsets run
  // −12…+14), so probing 36 h either side lands before and after any change
  // near it — ±12 h is not enough for a zone such as Auckland at +13.
  const SPAN = 36 * 60 * 60 * 1000;
  try {
    const before = zoneOffsetMs(wall - SPAN, timeZone);
    const after = zoneOffsetMs(wall + SPAN, timeZone);
    // An instant is right if the zone's clock reads `wall` at it.
    const fits = [wall - before, wall - after].filter((t) => t + zoneOffsetMs(t, timeZone) === wall);
    return new Date(fits.length > 0 ? Math.max(...fits) : wall - before).toISOString();
  } catch {
    return new Date(wall).toISOString();
  }
}

/** Today's date (yyyy-mm-dd) in IANA `timeZone`; UTC's for a zone the browser does not know. */
export function todayIn(timeZone: string): string {
  try {
    // en-CA formats as yyyy-mm-dd.
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date());
  } catch {
    return isoToday();
  }
}
