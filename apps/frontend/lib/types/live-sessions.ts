import type {
  AttendanceRowResponse,
  ChecklistItemResponse,
  LiveSessionDetailResponse,
  LiveSessionPageResponse,
  LiveSessionRow,
  LiveSessionsOverviewResponse,
  PastSessionRow,
} from "@builders-lms/api-types";
import type {
  AttendanceStatus,
  ChecklistPhase,
  RsvpResponse,
  SessionStatus,
} from "@/lib/validation/live-session-options";

/**
 * The Live Sessions responses with their vocabularies narrowed. The wire
 * carries `status`, `rsvp` and `phase` as plain strings — the backend
 * constrains them with CHECKs, which ts-rs cannot express — so the mappers in
 * `lib/api/live-sessions.ts` narrow them once.
 */

export type LiveSession = Omit<LiveSessionRow, "status"> & { status: SessionStatus };

export type ChecklistItem = Omit<ChecklistItemResponse, "phase"> & { phase: ChecklistPhase };

export type PastSession = Omit<PastSessionRow, "session"> & { session: LiveSession };

export type PastSessionPage = Omit<LiveSessionPageResponse, "rows"> & { rows: PastSession[] };

export type LiveSessionsOverview = Omit<
  LiveSessionsOverviewResponse,
  "upcoming" | "nextChecklist"
> & {
  upcoming: LiveSession[];
  nextChecklist: ChecklistItem[];
};

export type AttendanceRow = Omit<AttendanceRowResponse, "rsvp" | "status"> & {
  rsvp: RsvpResponse | null;
  status: AttendanceStatus | null;
};

export type LiveSessionDetail = Omit<
  LiveSessionDetailResponse,
  "session" | "checklist" | "attendance"
> & {
  session: LiveSession;
  checklist: ChecklistItem[];
  attendance: AttendanceRow[];
};
