import { utc } from "@/lib/date";
import {
  COMPLETION_SHORT_THRESHOLD,
  COMPLETION_THRESHOLD,
  COMPLETION_TONES,
  type AnalyticsTab,
} from "@/lib/validation/analytics-options";

/**
 * Everything the analytics figures imply for display. Pure, fixture-free and
 * client-safe — the shape of `lib/event-display.ts`.
 *
 * The chart's geometry is NOT here: it is pure arithmetic over `CHART`'s own
 * numbers, so it lives beside `CHART` in `lib/validation/analytics-options.ts`
 * rather than importing three constants back across a file boundary.
 *
 * The formatters below are hoisted and pinned to UTC per the rule in
 * `lib/date.ts`; twelve axis labels and ten table rows would otherwise build
 * one apiece.
 */

const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

const LAST_ACTIVE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-01" -> "Jan". */
export const monthTick = (ym: string) => MONTH_SHORT.format(utc(`${ym}-01`));

/**
 * "2026-09-26" -> "26 Sept 2026".
 *
 * The comp prints `24-6-2024` on all fourteen table rows — non-ISO, unpadded,
 * and the same date everywhere. Stored ISO, display derived. Nothing else in
 * the repo produces this form: `SHORT_DATE` in `lib/admin-display.ts` is the
 * closest and omits the year.
 */
export const lastActiveLabel = (iso: string) => LAST_ACTIVE.format(utc(iso));

/**
 * `1 learner` / `2 learners`, because the comp prints "1 Learners" twice and
 * "1 lessons" once.
 *
 * Two callers in this band. It earns its place on the repo-wide count rather
 * than the local one: the inline `${n === 1 ? "" : "s"}` idiom is hand-written
 * at eight sites already (`lib/admin-display.ts`, the groups index,
 * `delete-group-button.tsx`, `wizard-shell.tsx`, `day-events-modal.tsx`).
 * Pointing those at this helper is the follow-up; it wants a home in a shared
 * `lib/number.ts` rather than here, so that `lib/cohort-display.ts`'s fate —
 * becoming a utility module by accretion — does not repeat.
 */
export const plural = (count: number, noun: string, suffix = "s") =>
  `${count} ${noun}${count === 1 ? "" : suffix}`;

/** The bar's fill for a completion percent. One ramp — see COMPLETION_TONES. */
export function completionTone(percent: number) {
  if (percent >= COMPLETION_THRESHOLD) return COMPLETION_TONES.onTarget;
  if (percent >= COMPLETION_SHORT_THRESHOLD) return COMPLETION_TONES.short;
  return COMPLETION_TONES.failing;
}

/** Mean, rounded, guarded against an empty population. */
export const meanPercent = (values: readonly number[]) =>
  values.length === 0 ? 0 : Math.round(values.reduce((a, b) => a + b, 0) / values.length);

/** A count as a share of a total, rounded, guarded against a zero total. */
export const shareOf = (count: number, total: number) =>
  total === 0 ? 0 : Math.round((count / total) * 100);

/* ---------------------------------- Hrefs --------------------------------- */

const BASE = "/admin/analytics";

/**
 * The one URL contract for this route — the `lib/event-display.ts` shape,
 * where `monthHref`/`eventHref`/`dayHref` sit together over one `BASE`.
 *
 * There were two builders before this, in two files, disagreeing about whether
 * the overview URL carries `?tab=overview`. Both defaults are dropped, so the
 * canonical form of every page-1 overview link is the bare path.
 */
export const analyticsHref = (tab: AnalyticsTab, page = 1) =>
  tab === "overview" && page === 1
    ? BASE
    : `${BASE}?tab=${tab}${page > 1 ? `&page=${page}` : ""}`;
