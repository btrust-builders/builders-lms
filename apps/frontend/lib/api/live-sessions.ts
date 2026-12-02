import "server-only";
import { narrowed } from "@/lib/api/narrowed";
import type {
  ChecklistItem,
  LiveSession,
  LiveSessionDetail,
  LiveSessionsOverview,
  PastSessionPage,
} from "@/lib/types/live-sessions";
import {
  ATTENDANCE_STATUSES,
  CHECKLIST_PHASES,
  RSVP_RESPONSES,
  SESSION_STATUSES,
} from "@/lib/validation/live-session-options";
import type {
  ChecklistItemResponse,
  LiveSessionDetailResponse,
  LiveSessionPageResponse,
  LiveSessionRow,
  LiveSessionsOverviewResponse,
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

const toChecklist = (sessionId: string, items: ChecklistItemResponse[]): ChecklistItem[] =>
  items.map((item) => ({
    ...item,
    phase: narrowed("live_session", sessionId, "phase", item.phase, CHECKLIST_PHASES, "before"),
  }));

export const toSessionsOverview = (dto: LiveSessionsOverviewResponse): LiveSessionsOverview => ({
  ...dto,
  upcoming: dto.upcoming.map(toSession),
  // The next session that has not started — not necessarily `upcoming[0]`,
  // which may be under way — so the log names it generically.
  nextChecklist: toChecklist("next", dto.nextChecklist),
});

export const toPastSessionPage = (dto: LiveSessionPageResponse): PastSessionPage => ({
  ...dto,
  rows: dto.rows.map((row) => ({ ...row, session: toSession(row.session) })),
});

export const toSessionDetail = (dto: LiveSessionDetailResponse): LiveSessionDetail => {
  const id = dto.session.id;
  return {
    ...dto,
    session: toSession(dto.session),
    checklist: toChecklist(id, dto.checklist),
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
  };
};
