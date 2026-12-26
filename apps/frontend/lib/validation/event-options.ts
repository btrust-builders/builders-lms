import { identityOptions } from "@/lib/options";
import { oneOf } from "@/lib/validation/pathway-options";

/**
 * Event constants and vocabulary.
 *
 * NOTHING HERE MAY IMPORT ZOD — the same rule as `./admin-options` and
 * `./group-options`. The Schedule Event modal and the calendar chip are both
 * client-side and need the type list and its colours;
 * `./events` is the half with the schema.
 */

/** The six chips the Schedule Event modal draws, in its order (12489:74335). */
export const EVENT_TYPES = [
  "Guest lecture",
  "Cohort session",
  "Office hours",
  "Demo day",
  "Workshop",
  "Other",
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_TYPE_OPTIONS = identityOptions(EVENT_TYPES);

/**
 * The calendar chip's palette — Figma "Calendar Event Badge" (12381:60786).
 *
 * Not `BadgeTone`: these are the chip's own fills, two of which (sky, pink)
 * have no `Badge` tone, and the chip is 11px with an ellipsised label and a
 * trailing time, which no `Badge` draws.
 *
 * "Other" has NO drawn colour — the comp's variant set stops at five. Gray is
 * invented, chosen because it is the section's neutral; reusing one of the
 * five would make two types indistinguishable on a month grid.
 */
export const EVENT_TYPE_TONES: Record<EventType, string> = {
  "Guest lecture": "bg-yellow-50 text-yellow-700",
  "Cohort session": "bg-sky-50 text-sky-700",
  "Office hours": "bg-purple-50 text-purple-700",
  "Demo day": "bg-pink-50 text-pink-700",
  Workshop: "bg-orange-50 text-orange-700",
  Other: "bg-gray-100 text-gray-700",
};

/**
 * The platform pill's palette. Derived from an event's `location`, because the
 * comp draws ONE location input and TWO platform palettes — a stored
 * `platform` would be a field with no writer, the argument a cohort's
 * derived status already makes.
 *
 * Here rather than in `lib/event-display.ts` so that a designer changing the
 * Zoom pill finds it beside `EVENT_TYPE_TONES`, which is where every other
 * tone map in the repo lives. `blue-50/700` is its own ramp, NOT `Badge`'s
 * "blue" tone (which is `secondary-25/500`).
 */
export type EventPlatform = "zoom" | "meet" | "jitsi" | "other";

/** A call service's name: the event pill adds " Call", Session Details prints it bare. */
export const PLATFORM_NAMES: Record<Exclude<EventPlatform, "other">, string> = {
  zoom: "Zoom",
  meet: "Google Meet",
  jitsi: "Jitsi",
};

export const PLATFORM_TONES: Record<EventPlatform, string> = {
  zoom: "bg-blue-50 text-blue-700",
  meet: "bg-yellow-50 text-yellow-700",
  jitsi: "bg-teal-50 text-teal-700",
  other: "bg-gray-100 text-gray-700",
};

export const MAX_EVENT_TITLE_CHARS = 120;
export const MAX_EVENT_LOCATION_CHARS = 200;
export const MAX_EVENT_DESCRIPTION_CHARS = 1000;
export const MIN_EVENT_CAPACITY = 1;
export const MAX_EVENT_CAPACITY = 10000;

/** How many chips a day cell shows before it collapses to "N more…". */
export const MAX_CHIPS_PER_DAY = 3;

/** The faculty Notices & Events page's live tabs (Archive is drawn inert). */
export const FACULTY_NOTICE_TABS = ["notices", "calendar"] as const;
export type FacultyNoticeTab = (typeof FACULTY_NOTICE_TABS)[number];
export const asFacultyNoticeTab = (value: string | undefined) =>
  oneOf(value, FACULTY_NOTICE_TABS, "notices");
