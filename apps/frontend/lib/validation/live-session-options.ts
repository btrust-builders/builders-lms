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
