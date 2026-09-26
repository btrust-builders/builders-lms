import { isoToday, shiftMonth } from "@/lib/date";
import type { Event, NewEvent } from "@/lib/types/events";

/**
 * MOCK DATA for the Notices & Events screens. None of this is real.
 *
 * There is no `events` table — `apps/backend/src/routes/` exposes only
 * `/health` and `/auth/*`. So the screens run off this module, shaped as the
 * API responses they will become:
 *
 *     const list = eventsInMonth("2026-09");                    // today
 *     const list = await serverFetch<Event[]>(                  // later
 *       `/admin/events?month=2026-09`, { token });
 *
 * Same caveats as every other fixture module: process memory, resets on
 * restart, an HMR reload drops whatever was just created.
 *
 * DATES ARE LITERALS, never arithmetic on `Date.now()` — a fixture that
 * re-derives itself re-seeds on every HMR reload and cannot be screenshotted
 * twice (lesson 49). They are chosen around the build date, 2026-09-26, so
 * that every drawn state is reachable in a browser without editing this file:
 *
 *   - July 2026 reproduces the comp's month, including a 4-event day so the
 *     "2 more…" overflow is visible.
 *   - September 2026 carries the build date, so the "today" pill lands on a
 *     day that has content.
 *   - August 2026 is a six-row month, one "next" click from July.
 *   - Late September and October fill the Upcoming Events card past its
 *     fourth row, which the comp draws clipped.
 *   - All six types appear, including "Other", whose chip colour the comp
 *     never drew.
 *   - One Zoom link, one Google Meet link, one plain room name, so all three
 *     platform pills are reachable.
 *
 * They have a shelf life: `upcomingEvents()` filters on today, so the card
 * empties as these age out. The fix is a backend, not cleverer fixtures.
 */

const SEEDS: NewEvent[] = [
  /* ---- July 2026: the comp's month ---- */
  {
    // The comp writes "Friday Jul, 9"; 9 July 2026 is a Thursday. The weekday
    // is derived from the date, so it prints Thursday. Recorded as a deviation.
    title: "Socratic Seminar #24: Raw Transactions & Script PubKey",
    type: "Guest lecture",
    date: "2026-07-09",
    startTime: "09:00",
    endTime: "10:00",
    location: "https://us02web.zoom.us/j/8842019",
    capacity: 50,
    audience: ["All users"],
    description: "A walk through raw transaction construction and scriptPubKey.",
    host: "Stephanie Titcombe",
  },
  {
    title: "Mastering Bitcoin — weekly cohort call",
    type: "Cohort session",
    date: "2026-07-16",
    startTime: "15:00",
    endTime: "16:30",
    location: "https://meet.google.com/xqv-mnop-rst",
    capacity: 40,
    audience: ["Learner - Live cohort"],
    description: "Week 6: transaction fees and replace-by-fee.",
    host: "Josh Joshua",
  },
  /* A four-event day — the overflow case. */
  {
    title: "Office hours with the Rust faculty",
    type: "Office hours",
    date: "2026-07-17",
    startTime: "10:00",
    endTime: "11:00",
    location: "https://us02web.zoom.us/j/5510223",
    capacity: null,
    audience: ["Learner - Self-paced", "Faculty"],
    description: "Drop in with questions on the Rust for Bitcoiners track.",
    host: "Conor Straff",
  },
  {
    title: "Demo day rehearsal",
    type: "Demo day",
    date: "2026-07-17",
    startTime: "13:00",
    endTime: "14:00",
    location: "Lagos Hub, Room 2",
    capacity: 25,
    audience: ["Learner - Live cohort", "Mentor"],
    description: "Run-through ahead of Friday's demo day.",
    host: "Mathew Anders",
  },
  {
    title: "Workshop: signing a PSBT end to end",
    type: "Workshop",
    date: "2026-07-17",
    startTime: "16:00",
    endTime: "18:00",
    location: "https://meet.google.com/abc-defg-hij",
    capacity: 30,
    audience: ["All users"],
    description: "Bring a laptop with Bitcoin Core built.",
    host: "Abdul Wahab",
  },
  {
    title: "Community stand-up",
    type: "Other",
    date: "2026-07-17",
    startTime: "18:30",
    endTime: "19:00",
    location: "Discord — #general",
    capacity: null,
    audience: ["All users"],
    description: "Open floor.",
    host: "Umar Kol",
  },
  /* ---- August 2026: a six-row month ---- */
  {
    title: "Guest lecture: Lightning routing economics",
    type: "Guest lecture",
    date: "2026-08-12",
    startTime: "14:00",
    endTime: "15:30",
    location: "https://us02web.zoom.us/j/7781004",
    capacity: 100,
    audience: ["All users"],
    description: "How routing fees actually settle in practice.",
    host: "Stephanie Titcombe",
  },
  /* ---- September 2026: the build month, so "today" has content ---- */
  {
    title: "Bitcoin from CLI — cohort check-in",
    type: "Cohort session",
    date: "2026-09-26",
    startTime: "11:00",
    endTime: "12:00",
    location: "https://meet.google.com/klm-nopq-rst",
    capacity: 40,
    audience: ["Learner - Live cohort"],
    description: "Progress review and blockers.",
    host: "Josh Joshua",
  },
  {
    title: "Open Source Fellowship office hours",
    type: "Office hours",
    date: "2026-09-29",
    startTime: "09:30",
    endTime: "10:30",
    location: "https://us02web.zoom.us/j/9930112",
    capacity: null,
    audience: ["Faculty", "Mentor"],
    description: "Mentors and faculty only.",
    host: "Conor Straff",
  },
  /* ---- October 2026: fills the Upcoming card past its fourth row ---- */
  {
    title: "Demo day — Mastering Bitcoin cohort 1",
    type: "Demo day",
    date: "2026-10-02",
    startTime: "15:00",
    endTime: "17:00",
    location: "Lagos Hub, Main Room",
    capacity: 80,
    audience: ["All users"],
    description: "Eight projects, ten minutes each.",
    host: "Mathew Anders",
  },
  {
    title: "Workshop: running a signet node",
    type: "Workshop",
    date: "2026-10-07",
    startTime: "13:00",
    endTime: "15:00",
    location: "https://meet.google.com/uvw-xyza-bcd",
    capacity: 30,
    audience: ["Learner - Self-paced"],
    description: "From clone to first block.",
    host: "Abdul Wahab",
  },
  {
    title: "Moderator sync",
    type: "Other",
    date: "2026-10-14",
    startTime: "17:00",
    endTime: "17:45",
    location: "Discord — #moderators",
    capacity: null,
    audience: ["Moderator"],
    description: "Fortnightly.",
    host: "Umar Kol",
  },
];

export const events: Event[] = SEEDS.map((seed, index) => ({
  ...seed,
  id: `e${index + 1}`,
  createdAt: `2026-06-${String(index + 1).padStart(2, "0")}T09:00:00.000Z`,
}));

/* -------------------------------- Read path ------------------------------- */

/** Ascending by date, then start time, then title — so a render repeats. */
const byWhen = (a: Event, b: Event) =>
  a.date.localeCompare(b.date) ||
  a.startTime.localeCompare(b.startTime) ||
  a.title.localeCompare(b.title);

/** `ym` is "2026-09". String prefix, so no Date and no timezone. */
export function eventsInMonth(ym: string): Event[] {
  return events.filter((e) => e.date.startsWith(ym)).sort(byWhen);
}

export function upcomingEvents(limit?: number): Event[] {
  const today = isoToday();
  const list = events.filter((e) => e.date >= today).sort(byWhen);
  return limit ? list.slice(0, limit) : list;
}

export function eventsOnDay(iso: string): Event[] {
  return events.filter((e) => e.date === iso).sort(byWhen);
}

export function getEvent(id: string): Event | null {
  return events.find((e) => e.id === id) ?? null;
}

/**
 * The months `?month=` may address, widened a month past the data in both
 * directions so that the current month is always reachable even with nothing
 * in it, and so "next" from the last seeded month lands on a legitimately
 * empty month — the state the comp never draws but the data makes reachable.
 */
export function eventMonthRange(): { min: string; max: string } {
  // A scan, not a sort: `yyyy-mm` compares lexicographically, which is the
  // property this whole module leans on, and two extremes do not need an
  // ordering of the other eleven.
  let min = isoToday().slice(0, 7);
  let max = min;
  for (const event of events) {
    const ym = event.date.slice(0, 7);
    if (ym < min) min = ym;
    if (ym > max) max = ym;
  }
  return { min: shiftMonth(min, -1), max: shiftMonth(max, 1) };
}

/* -------------------------------- Mutators -------------------------------- */

const MAX_FIXTURES = 40;

export function addEvent(input: NewEvent): Event {
  const event: Event = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  events.unshift(event);
  events.length = Math.min(events.length, MAX_FIXTURES);
  return event;
}
