import { relativeAge } from "@/lib/admin-display";
import { clock12, utc } from "@/lib/date";
import type { ExternalLinkKind } from "@/lib/validation/pathway-options";
import type {
  CurriculumWeekResponse,
  GroupResponse,
  SessionResponse,
} from "@builders-lms/api-types";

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
 * "24-6-2024", exactly as the comps print it — unpadded day and month.
 *
 * Two callers with one format: `LearnerRow.enrolledOn` and
 * `FacultyPerson.addedOn`. It was `enrolledOnLabel` while there was one.
 *
 * Pinned to UTC, matching the rule `lib/date.ts` states: the wire carries an
 * instant (or a bare DATE, which parses as UTC midnight), and rendering it in
 * the viewer's zone would move the date for anyone west of Greenwich.
 */
export function shortDateLabel(iso: string): string {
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

/* ------------------------------- Overview tab ------------------------------ */

/**
 * The caption on an external link's action button.
 *
 * A pure function of `kind`, which is why only `kind` is stored. The fixture
 * kept the caption beside the link, so a new kind meant remembering to write
 * one — and a wrong one was a row nothing would ever correct.
 */
const EXTERNAL_LINK_ACTIONS: Record<ExternalLinkKind, string> = {
  discord: "Open channel",
  "video-call": "Join call",
  other: "Open link",
};

/** Keyed on the vocabulary, so a new kind does not compile until it has a caption. */
export const externalLinkActionLabel = (kind: ExternalLinkKind) => EXTERNAL_LINK_ACTIONS[kind];

/** Hoisted and UTC-pinned — see the rule in `lib/date.ts`. */
const WEEKDAY_DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * "Thu, Jun 11 • 4:00-5:00 PM" — the shape a live session and a breakout group
 * share. The meridiem is printed once when both ends share it, as the comps
 * draw it; a range across noon or midnight prints both, because one would be
 * wrong (the same call `dateRangeLabel` makes about the year). A missing end
 * drops the time clause rather than rendering half a range.
 */
function dayAndTime(date: string, startsAt: string | null, endsAt: string | null): string {
  const day = WEEKDAY_DATE.format(utc(date));
  if (!startsAt || !endsAt) return day;
  const start = clock12(startsAt);
  const end = clock12(endsAt);
  const range =
    start.meridiem === end.meridiem
      ? `${start.time}-${end.time} ${end.meridiem}`
      : `${start.time} ${start.meridiem}-${end.time} ${end.meridiem}`;
  return `${day} • ${range}`;
}

/**
 * The line under a Live Session — "Thu, Jun 14 • 4:00-5:00 PM GMT" — or the
 * offset under a Pacing row — "3 weeks after start date".
 *
 * One function over one table, because the two cards render the same six rows:
 * `publishBy` says which form the row carries, exactly as it does for a week.
 *
 * The comp writes "2 week after start date" for every row including the
 * plural ones. That is a typo rather than a style, and this pluralises —
 * `weekTimingLabel` already does the same for days. A span that is not a whole
 * number of weeks falls back to days rather than rounding, which would move a
 * deadline.
 */
export function sessionTimingLabel(
  session: Pick<
    SessionResponse,
    "publishBy" | "startsOn" | "startsAt" | "endsAt" | "timezoneLabel" | "daysAfterStart"
  >,
): string {
  if (session.publishBy === "days") {
    const days = session.daysAfterStart ?? 0;
    if (days % 7 === 0 && days > 0) {
      const weeks = days / 7;
      return `${weeks} ${weeks === 1 ? "week" : "weeks"} after start date`;
    }
    return `${days} ${days === 1 ? "day" : "days"} after start date`;
  }

  if (!session.startsOn) return "Not scheduled";

  const when = dayAndTime(session.startsOn, session.startsAt, session.endsAt);
  return session.timezoneLabel ? `${when} ${session.timezoneLabel}` : when;
}

/**
 * "Thu, Jun 14 • 4:00-5:00 PM" under a breakout group.
 *
 * No timezone suffix: the comp does not draw one here, unlike the live
 * sessions above it.
 */
export function groupScheduleLabel(
  group: Pick<GroupResponse, "meetsOn" | "startsAt" | "endsAt">,
): string {
  return group.meetsOn ? dayAndTime(group.meetsOn, group.startsAt, group.endsAt) : "Not scheduled";
}
