import type { BadgeTone } from "@/components/ui/badge";

/**
 * The Live Sessions vocabulary — Figma 13728:165017 (the index) and
 * 13728:166643 (Live Session Details).
 *
 * zod-free and fixture-free, like the other `*-options` modules: the register
 * is a client component and reads its pills from here (lessons 40 and 71). The
 * zod schema lives in `live-sessions.ts` and only the server action imports it.
 */

/** Mirrors `live_session_times.status`: against now, never stored. */
export const SESSION_STATUSES = ["upcoming", "live", "ended"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Mirrors `ATTENDANCE_STATUSES` and `live_session_attendance_status_valid`. */
export const ATTENDANCE_STATUSES = ["present", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

/** The register's "This session" pill. */
export const ATTENDANCE_STATUS = {
  present: { label: "Present", tone: "green" },
  absent: { label: "Absent", tone: "red" },
} as const satisfies Record<AttendanceStatus, { label: string; tone: BadgeTone }>;

/** Mirrors `RSVP_RESPONSES` and `live_session_rsvps_response_valid`. */
export const RSVP_RESPONSES = ["attending", "maybe", "declined"] as const;
export type RsvpResponse = (typeof RSVP_RESPONSES)[number];

/** The comp's RSVP pills: Attending, Maybe, Can't Attend. */
export const RSVP = {
  attending: { label: "Attending", tone: "green" },
  maybe: { label: "Maybe", tone: "yellow" },
  declined: { label: "Can’t Attend", tone: "red" },
} as const satisfies Record<RsvpResponse, { label: string; tone: BadgeTone }>;

/** A recording's pill — Past Sessions and Session Details. */
export const recordingPill = ({ published }: { published: boolean }) =>
  published
    ? ({ label: "Published", tone: "green" } as const)
    : ({ label: "Not published", tone: "gray" } as const);

/** Mirrors `MAX_MARKS`: the most marks one request may carry. */
export const MAX_MARKS = 500;

/* ------------------------- Schedule Live Session ------------------------- */

/** The Breakout Groups step's two ways to make groups — Figma 13728:177846 / 181162. */
export const BREAKOUT_MODES = ["auto", "homegroups"] as const;
export type BreakoutMode = (typeof BREAKOUT_MODES)[number];
export const BREAKOUT_MODE_OPTIONS = [
  { value: "auto", label: "Auto-generate" },
  { value: "homegroups", label: "Use existing homegroups" },
] as const satisfies readonly { value: BreakoutMode; label: string }[];

/** Mirror `models/live_session.rs`'s constants, which mirror the CHECKs. */
export const SESSION_TITLE_MAX_LENGTH = 160;
export const SESSION_LOCATION_MAX_LENGTH = 200;
/** Mirrors `TIMEZONE_MAX_LENGTH` (`models/curriculum.rs`). */
export const SESSION_TIMEZONE_MAX_LENGTH = 64;
export const SESSION_DESCRIPTION_MAX_LENGTH = 2000;
export const SESSION_ITEM_MAX_LENGTH = 120;
export const BREAKOUT_NAME_MAX_LENGTH = 80;
export const RESOURCE_URL_MAX_LENGTH = 2048;
/** The most agenda items, checklist items, links or breakout groups — each. */
export const MAX_SESSION_ITEMS = 20;
export const AGENDA_MINUTES = { min: 1, max: 480 } as const;
export const SESSION_CAPACITY = { min: 1, max: 500 } as const;
