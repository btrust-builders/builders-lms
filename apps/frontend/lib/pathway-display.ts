import { relativeAge } from "@/lib/admin-display";
import type { CurriculumWeekResponse } from "@builders-lms/api-types";

/**
 * Presentation for the pathway screens, matching `cohort-display.ts`,
 * `group-display.ts` and `event-display.ts`.
 *
 * `weekTimingLabel` used to be `timingLabel`, a private helper inside the
 * `"use server"` actions module — legal, because `"use server"` restricts
 * exports rather than helpers, but the wrong home now that the sentence is
 * rendered on read rather than written once at creation.
 */

/**
 * `LearnerRow.enrolledOn` — "24-6-2024", exactly as the comp prints it.
 *
 * Pinned to UTC, matching the rule `lib/date.ts` states: the wire carries an
 * instant, and rendering it in the viewer's zone would move the date for
 * anyone west of Greenwich.
 */
export function enrolledOnLabel(iso: string): string {
  const d = new Date(iso);
  return `${d.getUTCDate()}-${d.getUTCMonth() + 1}-${d.getUTCFullYear()}`;
}

/**
 * The sentence the curriculum tab prints under a week.
 *
 * Rendered here rather than stored, which is the whole point of keeping the
 * schedule as structured columns:
 *
 * - published → how long ago, via `relativeAge` from `lib/admin-display`,
 *   which the notices screens already use. A second ladder here disagreed
 *   with it at 24 hours and past 7 days. The wizard's old `timingLabel` had
 *   no published branch at all — it said "Published on enrolment" whenever
 *   `scheduled` was false — so the fixture's "12 hours ago" was comp copy it
 *   could never have produced. It is a real instant now, and will honestly
 *   drift to "13 hours ago".
 * - not scheduled → publishes the moment someone enrols.
 * - by days → N days after enrolment.
 * - by date → the wall-clock date, time and zone label the wizard collected.
 *
 * One known divergence from the comp, unavoidable: its third week reads
 * "...2026-08-24 12:00PM GMT+1", a format the wizard cannot collect — its
 * time input is `HH:mm` and its zone labels look like "(GMT+01:00)
 * Africa/Lagos". This renders the values that actually exist.
 */
export function weekTimingLabel(
  week: Pick<
    CurriculumWeekResponse,
    | "published"
    | "publishedAt"
    | "scheduled"
    | "publishBy"
    | "publishDate"
    | "publishTime"
    | "timezoneLabel"
    | "daysAfterEnrolment"
  >,
  now: Date = new Date(),
): string {
  if (week.published && week.publishedAt) return relativeAge(week.publishedAt, now);
  if (week.published) return "Published";
  if (!week.scheduled) return "Published on enrolment";

  if (week.publishBy === "days") {
    const days = week.daysAfterEnrolment ?? 0;
    return `To be published ${days} ${days === 1 ? "day" : "days"} after enrolment`;
  }

  if (!week.publishDate) return "Scheduled";

  // Postgres TIME serialises as HH:MM:SS; the wizard collects HH:MM and the
  // comp prints HH:MM, so the seconds are dropped rather than rendered.
  const time = week.publishTime?.slice(0, 5);
  const when = [week.publishDate, time].filter(Boolean).join(" ");
  return `To be published on ${when}${week.timezoneLabel ? ` ${week.timezoneLabel}` : ""}`;
}
