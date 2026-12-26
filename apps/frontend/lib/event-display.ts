import { clock12, shortMonth, utc } from "@/lib/date";
import type { Event } from "@/lib/types/events";
import { PLATFORM_NAMES, type EventPlatform } from "@/lib/validation/event-options";

/**
 * Everything an event's stored fields imply for display, plus the month-grid
 * arithmetic. Pure, fixture-free, and callable from a client component — the
 * shape of `lib/cohort-display.ts`.
 *
 * Every formatter here is hoisted and pinned to `timeZone: "UTC"`, per the
 * rule in `lib/date.ts`. A month grid would otherwise build 35 of them, and an
 * event on the 18th would render "Friday 17 July" west of Greenwich.
 */

const DAY_MONTH = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const FULL_DATE = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const WEEKDAY_SHORT = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });

/** "2026-07-09" -> "Friday Jul 9". */
export const eventDayLabel = (date: string) => DAY_MONTH.format(utc(date)).replace(",", "");

/** "2026-07-09" -> "Friday, 9 July 2026". */
export const eventFullDateLabel = (date: string) => FULL_DATE.format(utc(date));

/** "2026-07" -> "July 2026". */
export const monthLabel = (ym: string) => MONTH_YEAR.format(utc(`${ym}-01`));

/** "Tue" — the faculty Upcoming row's weekday. */
export const eventWeekdayLabel = (date: string) => WEEKDAY_SHORT.format(utc(date));

/** The faculty Upcoming row's date tile: `{ month: "JUN", day: "24" }`. */
export const eventDateTile = (date: string) => ({
  month: shortMonth(date).toUpperCase(),
  day: String(utc(date).getUTCDate()),
});

/** "09:00" -> "9:00AM". */
export function eventTimeLabel(hhmm: string) {
  const { time, meridiem } = clock12(hhmm);
  return `${time}${meridiem}`;
}

export const eventTimeRangeLabel = (start: string, end: string) =>
  `${eventTimeLabel(start)} - ${eventTimeLabel(end)}`;

/**
 * The row's meta line: "Friday Jul 16 • 3:00PM • Host: Josh Joshua". No
 * "Host:" segment when there is no host — the account is gone.
 */
export const eventMetaLine = (event: Pick<Event, "date" | "startTime" | "host">) =>
  [eventDayLabel(event.date), eventTimeLabel(event.startTime), event.host && `Host: ${event.host}`]
    .filter(Boolean)
    .join(" • ");

/**
 * The platform pill, derived from the location.
 *
 * The comp draws ONE location input and TWO platform palettes, so the palette
 * has to come from the value — a stored `platform` would be a field with no
 * writer, the argument a cohort's derived status already makes.
 *
 * Host-sniffing is a heuristic and a vanity domain fronting Zoom will read as
 * in-person. The fallback is a neutral pill carrying the raw text, never a
 * wrong brand, which is the failure mode worth having.
 */
export function eventPlatform(location: string): { label: string; platform: EventPlatform } {
  const value = location.trim();
  if (!value) return { label: "", platform: "other" };
  let host = "";
  try {
    host = new URL(value.startsWith("http") ? value : `https://${value}`).hostname.toLowerCase();
  } catch {
    host = "";
  }
  const platform: EventPlatform = /(^|\.)zoom\.us$/.test(host)
    ? "zoom"
    : host === "meet.google.com"
      ? "meet"
      : /jit\.si$|jitsi/.test(host)
        ? "jitsi"
        : "other";
  return platform === "other"
    ? { label: value, platform }
    : { label: `${PLATFORM_NAMES[platform]} Call`, platform };
}

/* ------------------------------- Month grid ------------------------------- */

export interface DayCell {
  /** yyyy-mm-dd */
  iso: string;
  day: number;
  inMonth: boolean;
}

/**
 * The weeks of `ym`, Sunday-first, including the leading and trailing days
 * that fill the first and last rows.
 *
 * All UTC — `getUTCDay()`, never `getDay()`, or a server in UTC-5 computes a
 * different leading offset than the stored dates assume.
 *
 * The row count is NOT fixed at the comp's five. Feb 2026 needs four (it
 * starts on a Sunday), Jul 2026 five, Aug 2026 six. Squeezing every month into
 * one height would drop the event stack below its own overflow threshold and
 * silently change how many chips a cell shows, per month.
 */
export function monthGrid(ym: string): DayCell[][] {
  const [y, m] = ym.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const lead = first.getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const total = Math.ceil((lead + days) / 7) * 7;

  const cells: DayCell[] = [];
  for (let i = 0; i < total; i++) {
    const d = new Date(Date.UTC(y, m - 1, 1 - lead + i));
    cells.push({
      iso: d.toISOString().slice(0, 10),
      day: d.getUTCDate(),
      inMonth: d.getUTCMonth() === m - 1,
    });
  }
  const weeks: DayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Group a month's events by day. Presentation, so it lives here, not in the API mapper. */
export function eventsByDate(events: readonly Event[]): Map<string, Event[]> {
  const out = new Map<string, Event[]>();
  for (const event of events) {
    const list = out.get(event.date);
    if (list) list.push(event);
    else out.set(event.date, [event]);
  }
  return out;
}

/**
 * What a day cell shows, and how many it hides — ONE derivation, so the count
 * and the list cannot disagree.
 *
 * The comp draws a clipped 74px stack AND a computed "2 more...", which means
 * the comp itself did this arithmetic. Reproducing only the clip and hoping
 * the printed number agrees is the failure lesson 38 is about.
 */
export function daySplit(events: readonly Event[], max: number) {
  if (events.length <= max) return { shown: events, hidden: 0 };
  return { shown: events.slice(0, max - 1), hidden: events.length - (max - 1) };
}

/* ---------------------------------- Hrefs --------------------------------- */

/** The admin Notices & Events page — the base every admin event link hangs off. */
export const ADMIN_EVENTS_BASE = "/admin/notices";

/**
 * The calendar's links, over the page that draws it: `ADMIN_EVENTS_BASE`, or
 * a faculty tab such as `/dashboard/notices?tab=calendar`. The base is parsed
 * rather than appended to, so a query it already carries is kept and every
 * value is encoded.
 */
export function eventLinks(base: string) {
  const href = (params: Record<string, string>) => {
    const url = new URL(base, "http://base.invalid");
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    return `${url.pathname}${url.search}`;
  };
  return {
    monthHref: (ym: string) => href({ month: ym }),
    /** `ym` is required: a `?event=` with no `?month=` would leave the modal and
     *  the calendar behind it disagreeing about which month is displayed. */
    eventHref: (id: string, ym: string) => href({ month: ym, event: id }),
    dayHref: (iso: string, ym: string) => href({ month: ym, day: iso }),
  };
}

/* Opener ids, so a modal mounted BY a navigation can put focus back where it
 * came from. `<dialog>` restores to whatever held focus when `showModal()` ran,
 * and that node may be one React has since replaced, so the restore lands on
 * `<body>`. The surface is part of the id because the same event can be drawn
 * both in the Upcoming card and in a calendar cell, and two elements sharing
 * one id is invalid HTML that `getElementById` resolves by document order. */
export const eventOpenerId = (id: string, surface: "row" | "cell") =>
  `event-open-${surface}-${id}`;
export const dayOpenerId = (iso: string) => `day-open-${iso}`;
