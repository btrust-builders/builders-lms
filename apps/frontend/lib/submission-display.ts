import { plural } from "@/lib/analytics-display";
import { DAY_MONTH, elapsed, TIME_24H, utc } from "@/lib/date";
import { weekLabel } from "@/lib/types/pathways";
import type { SubmissionFilters } from "@/lib/types/submissions";

/**
 * How the Submissions screens print their figures — Figma 13728:148191 and
 * 13728:165786. Every formatter is pinned to UTC (the rule `lib/date.ts`
 * states), and nothing here reads a clock it is not handed, so a server render
 * and its caption cannot disagree.
 */

/** A submission's Review page — every queue row and the dashboard's queue link here. */
export const submissionHref = (id: string) => `/dashboard/submissions/${encodeURIComponent(id)}`;

/**
 * The queue's filters as query params — the page's URL and the API's
 * `GET /faculty/submissions` take the same names. Empty filters and page 1
 * are left out.
 */
export function submissionParams({ cohort, status, q, enrolment, page = 1 }: SubmissionFilters) {
  const params = new URLSearchParams();
  if (cohort) params.set("cohort", cohort);
  if (status) params.set("status", status);
  if (q) params.set("q", q);
  if (enrolment) params.set("enrolment", enrolment);
  if (page > 1) params.set("page", String(page));
  return params;
}

/** The Submission Queue, filtered: the page's own links, a cohort's tab, the dashboard. */
export function submissionsHref(filters: SubmissionFilters = {}) {
  const qs = submissionParams(filters).toString();
  return qs ? `/dashboard/submissions?${qs}` : "/dashboard/submissions";
}

/** The queue narrowed to one learner's enrolment — the roster's "View submissions". */
export const learnerSubmissionsHref = (enrolment: string) => submissionsHref({ enrolment });

/**
 * "W.03" — the curriculum's own week label (`weekLabel`), so a week reads the
 * same on the queue as on the pathway it belongs to. The comp's "W3" is the
 * same week in another spelling. `weekNumber` is 1-based; `weekLabel` takes the
 * 0-based index.
 */
export const weekShortLabel = (weekNumber: number) => weekLabel(weekNumber - 1);

/**
 * How long something has been waiting: "under a minute", "45 minutes",
 * "5 hours", "4 days" — never "0 minutes", which `ageOf` calls "just now".
 */
function waitedFor(iso: string, now: Date) {
  const { count, unit } = elapsed(iso, now);
  return count === 0 && unit === "minute" ? "under a minute" : plural(count, unit);
}

/**
 * The Pending tile's caption: the age of the oldest pending submission, or
 * that nothing is waiting. Shared by the queue page and the dashboard's
 * cohort card, which draw the same count.
 */
export const oldestWaitingCaption = (oldestPendingAt: string | null, now: Date = new Date()) =>
  oldestPendingAt ? `Oldest waiting ${waitedFor(oldestPendingAt, now)}` : "Nothing waiting";

const DAYS = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/** "1.8 days" from the API's mean hours; "—" with no reviews to average. */
export function turnaroundLabel(hours: number | null) {
  if (hours === null) return "—";
  const days = DAYS.format(hours / 24);
  return `${days} ${days === "1" ? "day" : "days"}`;
}

/** The target the comp prints under Average Turnaround. */
export const TURNAROUND_TARGET_CAPTION = "Target: Under 3 days";

/** "22 Jun, 09:14 UTC" — an instant, so it names its zone (as `sentLabel`). */
export function submittedAtLabel(iso: string) {
  const at = new Date(iso);
  return `${DAY_MONTH.format(at)}, ${TIME_24H.format(at)} UTC`;
}

/** "23 Jun" — a due date is a calendar day, not an instant. */
export const dueLabel = (isoDate: string) => DAY_MONTH.format(utc(isoDate));

/**
 * "11/20" or "17.5/20" — a week's mean, to one decimal and no trailing ".0" —
 * or "-" while nothing that week is fully scored, the comp's dash.
 */
export const scoreLabel = (average: number | null, max: number) =>
  average === null ? "-" : `${Number(average.toFixed(1))}/${max}`;

/**
 * Whether a learner-supplied URL may be rendered as a link: http(s) only, so a
 * `javascript:` URL is shown as text, never as something to click.
 */
export function isWebUrl(url: string) {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** Whether a link points at GitHub — the Learner's Submission card's "Open in GitHub". */
export const isGithubUrl = (url: string) =>
  isWebUrl(url) && ["github.com", "www.github.com"].includes(new URL(url).hostname);
