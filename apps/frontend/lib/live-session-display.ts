import { utc } from "@/lib/date";
import { eventPlatform, eventWeekdayLabel } from "@/lib/event-display";
import type { LiveSession } from "@/lib/types/live-sessions";

/**
 * How a live session reads — importable from a client component (no
 * `server-only`, no zod).
 *
 * A session is stored as its wall-clock date and times plus its IANA zone,
 * and the API also sends the instants. The date and times are printed as
 * stored ("Tue • 17:00-18:30 GMT"); the zone's offset is taken AT the
 * session's instant, so a zone with summer time names the right half of the
 * year. "Starts in 2 days" and Start Session use the instants.
 */

const MONTH_SHORT = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const FULL_DATE = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "JUN" over "24" — the comp's date tile, day zero-padded ("01"). */
export const sessionDateTile = (date: string) => ({
  month: MONTH_SHORT.format(utc(date)).toUpperCase(),
  day: String(utc(date).getUTCDate()).padStart(2, "0"),
});

/** "4 Aug 2026" — a Past Sessions row; the term spans a year boundary. */
export const sessionDateLabel = (date: string) => DAY_MONTH_YEAR.format(utc(date));

/** "Tuesday, 4 August 2026" — Session Details' Date. */
export const sessionFullDateLabel = (date: string) => FULL_DATE.format(utc(date));

/** "17:00:00" -> "17:00". */
const hhmm = (time: string) => time.slice(0, 5);

const zoneNames = new Map<string, Intl.DateTimeFormat>();

/**
 * "GMT", "GMT+1", "GMT-5" — the zone's offset at `instant`. The offset form,
 * not the short name: `Etc/GMT` names itself "UTC" in that style, and a
 * name like "CAT" means nothing to half the cohort.
 */
export function zoneLabel(timezone: string, instant: string) {
  let format = zoneNames.get(timezone);
  if (!format) {
    try {
      format = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, timeZoneName: "shortOffset" });
    } catch {
      // A zone this runtime does not know — say the id rather than a wrong name.
      return timezone;
    }
    zoneNames.set(timezone, format);
  }
  const offset =
    format.formatToParts(new Date(instant)).find((part) => part.type === "timeZoneName")?.value ??
    timezone;
  // Intl spells a zero offset "GMT+0"; the comp, and everyone, writes "GMT".
  return offset === "GMT+0" ? "GMT" : offset;
}

type Timing = Pick<LiveSession, "date" | "startTime" | "endTime" | "timezone" | "startsAt">;

/** "17:00 - 18:30 GMT" — Session Details' Time. */
export const sessionTimeLabel = (s: Timing) =>
  `${hhmm(s.startTime)} - ${hhmm(s.endTime)} ${zoneLabel(s.timezone, s.startsAt)}`;

/** "Tue • 17:00-18:30 GMT" — every list row and the details header. */
export const sessionWhenLabel = (s: Timing) =>
  `${eventWeekdayLabel(s.date)} • ${hhmm(s.startTime)}-${hhmm(s.endTime)} ${zoneLabel(s.timezone, s.startsAt)}`;

/**
 * The time until `startsAt` in its largest whole unit — "2 days", "5 hours",
 * "under a minute" — rounded down, as `elapsed` rounds an age.
 */
export function timeUntil(startsAt: string, now: Date) {
  const minutes = Math.max(0, Math.floor((new Date(startsAt).getTime() - now.getTime()) / 60_000));
  if (minutes < 1) return "under a minute";
  const [count, unit] =
    minutes < 60
      ? [minutes, "minute"]
      : minutes < 24 * 60
        ? [Math.floor(minutes / 60), "hour"]
        : [Math.floor(minutes / (24 * 60)), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/** The header's pill: "Starts in 2 days", "Live now", "Ended". */
export function sessionStatusPill(s: Pick<LiveSession, "status" | "startsAt">, now: Date) {
  switch (s.status) {
    case "upcoming":
      return { label: `Starts in ${timeUntil(s.startsAt, now)}`, tone: "yellow" as const };
    case "live":
      return { label: "Live now", tone: "green" as const };
    case "ended":
      return { label: "Ended", tone: "gray" as const };
  }
}

/**
 * The location as a link, when it is one: http(s) only, so a stored
 * `javascript:` or a room name is never an href.
 */
export function meetingUrl(location: string): string | null {
  try {
    const url = new URL(location.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** How far ahead Start Session opens: a week, so a weekly cohort's next session. */
const JOINABLE_AHEAD_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Where Start Session goes, or `null` when it is not offered: a session under
 * way, or one starting within the week — one rule for the index, the cohort
 * tab's hero and the details page, which cannot know whether its session is
 * "the next" one — and only by a real link.
 */
export function joinUrl(s: Pick<LiveSession, "status" | "location" | "startsAt">, now: Date) {
  const soon =
    s.status === "upcoming" && new Date(s.startsAt).getTime() - now.getTime() <= JOINABLE_AHEAD_MS;
  return s.status === "live" || soon ? meetingUrl(s.location) : null;
}

/** Session Details' Location: the call's service by name, else the text as stored. */
export function locationLabel(location: string) {
  const { platform, label } = eventPlatform(location);
  return platform === "other" ? label || "—" : PLATFORM_NAMES[platform];
}

const PLATFORM_NAMES = { zoom: "Zoom", meet: "Google Meet", jitsi: "Jitsi" } as const;

/** "00:10" — an agenda line's offset from the start, as the comp prints it. */
const offsetLabel = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Each agenda item with its offset from the start, and the total minutes. */
export function agendaWithOffsets<T extends { minutes: number }>(items: readonly T[]) {
  let at = 0;
  const rows = items.map((item) => {
    const row = { ...item, offset: offsetLabel(at) };
    at += item.minutes;
    return row;
  });
  return { rows, total: at };
}

/** "28/35", or "—" before the register has any mark. */
export const attendanceFraction = (present: number | null, expected: number) =>
  present === null ? "—" : `${present}/${expected}`;

/** One session's details page. */
export const sessionHref = (id: string) => `/dashboard/sessions/${encodeURIComponent(id)}`;

/** The Live Sessions index, narrowed to a cohort and/or on a page of Past Sessions. */
export function sessionsHref({ cohort, page = 1 }: { cohort?: string; page?: number } = {}) {
  const params = new URLSearchParams();
  if (cohort) params.set("cohort", cohort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/dashboard/sessions?${qs}` : "/dashboard/sessions";
}
