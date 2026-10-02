import { oneOf } from "@/lib/validation/pathway-options";

/**
 * Analytics constants and narrowing helpers.
 *
 * NOTHING HERE MAY IMPORT ZOD — the same rule as `./admin-options`,
 * `./cohort-options`, `./group-options` and `./event-options`.
 *
 * Unusually, there is no `./analytics.ts` beside this file: the whole band is
 * read-only, so there is no schema half to split from. That also means this
 * route should ship ZERO zod, which is worth asserting with the bundle grep
 * rather than assuming.
 */

/* ---------------------------------- Tabs ---------------------------------- */

/**
 * The three frames are three states of ONE page, selected by the segmented
 * pill — they are not three routes. `?tab=` drives them, so every state is a
 * real URL and the page stays a server component.
 */
export const ANALYTICS_TABS = ["overview", "live", "self-paced"] as const;
export type AnalyticsTab = (typeof ANALYTICS_TABS)[number];

export const ANALYTICS_TAB_LABELS: Record<AnalyticsTab, string> = {
  overview: "Program Overview",
  live: "Live Cohort",
  "self-paced": "Self-Paced",
};

export const asAnalyticsTab = (value: string | undefined) =>
  oneOf(value, ANALYTICS_TABS, "overview");

/**
 * The date-range row, drawn on all three frames.
 *
 * Only "All time" is reachable, because it is what every figure is: a count
 * over every enrolment as it stands. The comp selects "Last 7 days", but
 * nothing records activity to window by, and there is NO Custom date picker
 * anywhere in the Figma file — Cohorts got one (12489:92490), Analytics did
 * not. So the rest render as drawn and disabled rather than as hrefs that
 * change nothing, the same call the event calendar's Week and Day tabs get.
 */
export const RANGE_TABS = [
  "Last 7 days",
  "Last 30 days",
  "This Cohort Cycle",
  "All time",
  "Custom",
] as const;

export const ACTIVE_RANGE = "All time" satisfies (typeof RANGE_TABS)[number];

/**
 * What an unbacked figure says instead of a number: scores, attendance,
 * check-ins, last active and module completion are recorded nowhere, and an
 * invented number on an analytics page is worse than none.
 */
export const NOT_TRACKED = "Not tracked yet";

/* ------------------------------- Completion ------------------------------- */

/** The target the Pathway Performance card prints above its own slider. */
export const COMPLETION_THRESHOLD = 75;

/**
 * ONE completion ramp, where the comp gives two that contradict each other.
 *
 * Program Overview draws 68% in pink (red-300) and 55% in grey (gray-400);
 * Self-Paced draws 68% yellow and 52% red, on a card built from the same
 * component. Self-Paced's ramp wins because it uses only the repo's standard
 * status colours — pink and grey appear on no other status anywhere — and
 * because it is the one that can be anchored on the 75% the card itself states.
 *
 * Boundaries: >= 75 is on target, >= 55 is short of it, below that is failing.
 * Derived, never stored, so the two cards cannot drift apart again.
 */
export const COMPLETION_TONES = {
  onTarget: "bg-green-600",
  short: "bg-yellow-600",
  failing: "bg-red-500",
} as const;

export const COMPLETION_SHORT_THRESHOLD = 55;

/* --------------------------- Grade distribution --------------------------- */

/**
 * The three buckets, in the order the card draws them. The boundaries are
 * counted server-side — `PROGRESS_OUTSTANDING` (90) and `PROGRESS_PASSING`
 * (70) in `apps/backend/src/models/analytics.rs` — and the labels here state
 * them, so change both together. "Grade" is progress: no grades are recorded.
 */
export const GRADE_BUCKETS = [
  { key: "outstanding", label: "Outstanding (Grade >= 90%)", bar: "bg-accent-600" },
  { key: "passing", label: "Passing (Grade 70% - 89%)", bar: "bg-secondary-600" },
  { key: "support", label: "Needs Support (< 70%)", bar: "bg-red-600" },
] as const;

/** Key to bar fill, hoisted — the map is invariant, so it is not per-render. */
export const GRADE_BUCKET_TONES: Record<string, string> = Object.fromEntries(
  GRADE_BUCKETS.map((b) => [b.key, b.bar]),
);

/* ----------------------------- Learner status ----------------------------- */

/**
 * The COARSE read of a learner's status: three values where
 * `LearnerProgressStatus` has five.
 *
 * DELIBERATE, and it diverges from `components/admin/learners-table.tsx`, which
 * prints all five. Collapsing `behind` into "At risk" is what makes this badge
 * agree with the At-Risk card, which counts `behind` + `at-risk`
 * (`DROPOUT_RISK_STATUSES` in the backend) — a learner the card flags must not
 * read "Behind" in the table beside it.
 *
 * The cost, recorded rather than hidden: the SAME learner reads "Behind"
 * (yellow) on the cohort roster and "At risk" (red) here. Raised with the
 * designer. The three pairs below are the ones `users-table.tsx` already uses,
 * so the palette is not a third invention.
 */
export const LEARNER_STATUS_SUMMARY = {
  "on-track": { label: "Active", tone: "green" },
  completed: { label: "Active", tone: "green" },
  behind: { label: "At risk", tone: "red" },
  "at-risk": { label: "At risk", tone: "red" },
  suspended: { label: "Inactive", tone: "gray" },
} as const;

/* ---------------------------------- Chart --------------------------------- */

/**
 * Engagement chart geometry, measured off Figma 12489:92539.
 *
 * The chart is 679x279 with the plot area inset [16, 0, 52, 60], which is where
 * 619x211 comes from. The bar strip is inset a further 20px each side, so
 * twelve 32px bars leave eleven gutters of 17.727px — see `barGutter`, which
 * derives that rather than hardcoding it.
 */
export const CHART = {
  width: 679,
  height: 279,
  padTop: 16,
  padLeft: 60,
  padBottom: 52,
  barWidth: 32,
  barRadius: 6,
  bars: 12,
  /** The bar strip is inset inside the plot area — the comp's `px-20`. */
  barPadX: 20,
  /** The rules stop 10px short of the plot's left edge: 609 across 619. */
  gridInset: 10,
  /**
   * The comp's own axis reads 1000/750/500/250/50/0 at EQUAL spacing, which is
   * not a scale — 250 to 50 is 200 units in the same distance that 1000 to 750
   * is 250, and 50 to 0 is 50 units in the same distance again. No bar drawn
   * against it can be read. Replaced with a linear axis in six even steps,
   * its top scaled to the data — see `chartMax`.
   */
  ticks: 6,
} as const;

const CHART_PLOT_WIDTH = CHART.width - CHART.padLeft;
export const CHART_PLOT_HEIGHT = CHART.height - CHART.padTop - CHART.padBottom;

/** The bar strip: the plot area less the 20px it is inset on each side. */
const BAR_STRIP = CHART_PLOT_WIDTH - 2 * CHART.barPadX;

/**
 * Twelve 32px bars justified across the strip: eleven equal gutters of 17.727.
 * Derived rather than hardcoded so the bars stay evenly spread if the plot
 * width, the inset or the bar count ever moves.
 */
export const barGutter = (BAR_STRIP - CHART.bars * CHART.barWidth) / (CHART.bars - 1);

/** Left edge of bar `index`, in SVG user units. */
export const barX = (index: number) =>
  CHART.padLeft + CHART.barPadX + index * (CHART.barWidth + barGutter);

/**
 * The axis top for a tallest bar of `peak`: the smallest multiple of five
 * "nice" steps (1, 2 or 5 × 10ⁿ) that holds it, so every rule lands on a
 * whole number of enrolments. Never below 5, so an empty year still draws a
 * readable axis.
 */
export function chartMax(peak: number) {
  const intervals = CHART.ticks - 1;
  const raw = Math.max(1, Math.ceil(peak / intervals));
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  return step * intervals;
}

/** A value in 0..max as a height in pixels. Linear. */
export const barHeight = (value: number, max: number) =>
  (Math.max(0, value) / max) * CHART_PLOT_HEIGHT;

/** The y of a horizontal rule at `value`, measured from the top of the SVG. */
export const valueY = (value: number, max: number) =>
  CHART.padTop + CHART_PLOT_HEIGHT - barHeight(value, max);

/** The six axis rules, top to bottom: `max` … 0, each with the y it sits at. */
export const chartTicks = (max: number) =>
  Array.from({ length: CHART.ticks }, (_, i) => {
    const value = max - (i * max) / (CHART.ticks - 1);
    return { value, y: valueY(value, max) };
  });

/**
 * Two series, not the three the comp stacks.
 *
 * The third segment is a pale gray-200 cap that the legend never names, so
 * nothing on the page says whether it is headroom, a third audience, or a
 * leftover. Where the geometry and the label disagree, the label wins
 * (lesson 38) — and the platform only has two engagement modes anyway.
 */
export const CHART_SERIES = [
  { key: "live", label: "Live Cohort", fill: "fill-gray-700", dot: "bg-gray-700" },
  { key: "selfPaced", label: "Self Paced", fill: "fill-accent-700", dot: "bg-accent-700" },
] as const;

