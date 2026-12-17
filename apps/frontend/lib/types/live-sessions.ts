import type {
  AttendanceRowResponse,
  LiveSessionDetailResponse,
  LiveSessionPageResponse,
  LiveSessionRow,
  LiveSessionsOverviewResponse,
  PastSessionRow,
  UpcomingSessionsResponse,
} from "@builders-lms/api-types";
import type {
  AttendanceStatus,
  RsvpResponse,
  SessionStatus,
} from "@/lib/validation/live-session-options";

/**
 * The Live Sessions responses with their vocabularies narrowed. The wire
 * carries `status` and `rsvp` as plain strings — the backend constrains them
 * with CHECKs, which ts-rs cannot express — so the mappers in
 * `lib/api/live-sessions.ts` narrow them once.
 */

export type LiveSession = Omit<LiveSessionRow, "status"> & { status: SessionStatus };

export type PastSession = Omit<PastSessionRow, "session"> & { session: LiveSession };

export type PastSessionPage = Omit<LiveSessionPageResponse, "rows"> & { rows: PastSession[] };

export type UpcomingSessions = Omit<UpcomingSessionsResponse, "sessions"> & {
  sessions: LiveSession[];
};

export type LiveSessionsOverview = Omit<LiveSessionsOverviewResponse, "upcoming"> & {
  upcoming: UpcomingSessions;
};

export type AttendanceRow = Omit<AttendanceRowResponse, "rsvp" | "status"> & {
  rsvp: RsvpResponse | null;
  status: AttendanceStatus | null;
};

export type LiveSessionDetail = Omit<LiveSessionDetailResponse, "session" | "attendance"> & {
  session: LiveSession;
  attendance: AttendanceRow[];
};
