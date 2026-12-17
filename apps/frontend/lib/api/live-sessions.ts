import "server-only";
import { narrowed } from "@/lib/api/narrowed";
import type {
  LiveSession,
  LiveSessionDetail,
  LiveSessionsOverview,
  PastSessionPage,
  UpcomingSessions,
} from "@/lib/types/live-sessions";
import {
  ATTENDANCE_STATUSES,
  RSVP_RESPONSES,
  SESSION_STATUSES,
} from "@/lib/validation/live-session-options";
import type {
  LiveSessionDetailResponse,
  LiveSessionPageResponse,
  LiveSessionRow,
  LiveSessionsOverviewResponse,
  UpcomingSessionsResponse,
} from "@builders-lms/api-types";

/**
 * The Live Sessions mappers: each narrows the wire's plain-string vocabularies
 * through `narrowed`, which logs a value outside the known set rather than
 * rendering it silently as the fallback. The readers are in `faculty.ts`.
 */

const toSession = (row: LiveSessionRow): LiveSession => ({
  ...row,
  status: narrowed("live_session", row.id, "status", row.status, SESSION_STATUSES, "ended"),
});

export const toUpcomingSessions = (dto: UpcomingSessionsResponse): UpcomingSessions => ({
  ...dto,
  sessions: dto.sessions.map(toSession),
});

export const toSessionsOverview = (dto: LiveSessionsOverviewResponse): LiveSessionsOverview => ({
  ...dto,
  upcoming: toUpcomingSessions(dto.upcoming),
});

export const toPastSessionPage = (dto: LiveSessionPageResponse): PastSessionPage => ({
  ...dto,
  rows: dto.rows.map((row) => ({ ...row, session: toSession(row.session) })),
});

export const toSessionDetail = (dto: LiveSessionDetailResponse): LiveSessionDetail => ({
  ...dto,
  session: toSession(dto.session),
  attendance: dto.attendance.map((row) => ({
    ...row,
    rsvp:
      row.rsvp === null
        ? null
        : narrowed("live_session_rsvp", row.enrolmentId, "rsvp", row.rsvp, RSVP_RESPONSES, "maybe"),
    status:
      row.status === null
        ? null
        : narrowed(
            "live_session_attendance",
            row.enrolmentId,
            "status",
            row.status,
            ATTENDANCE_STATUSES,
            "absent",
          ),
  })),
});
