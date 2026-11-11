import "server-only";
import { narrowed } from "@/lib/api/narrowed";
import type {
  SubmissionDetail,
  SubmissionQueuePage,
  SubmissionQueueRow,
  SubmissionsOverview,
} from "@/lib/types/submissions";
import {
  MESSAGE_AUTHOR_ROLES,
  SUBMISSION_STATUSES,
  SUBMISSION_TYPES,
} from "@/lib/validation/submission-options";
import type {
  SubmissionDetailResponse,
  SubmissionPageResponse,
  SubmissionRow,
  SubmissionsOverviewResponse,
} from "@builders-lms/api-types";

/**
 * The Submissions mappers: each narrows the wire's plain-string vocabularies
 * through `narrowed`, which logs a value outside the known set rather than
 * rendering it silently as the fallback. The readers are in `faculty.ts`.
 */

const status = (id: string, value: string) =>
  narrowed("submission", id, "status", value, SUBMISSION_STATUSES, "pending");

const submissionType = (resource: string, id: string, value: string) =>
  narrowed(resource, id, "submissionType", value, SUBMISSION_TYPES, "written");

export const toSubmissionRow = (row: SubmissionRow): SubmissionQueueRow => ({
  ...row,
  status: status(row.id, row.status),
  submissionType: submissionType("submission", row.id, row.submissionType),
});

export const toSubmissionPage = (dto: SubmissionPageResponse): SubmissionQueuePage => ({
  ...dto,
  rows: dto.rows.map(toSubmissionRow),
});

export const toSubmissionsOverview = (dto: SubmissionsOverviewResponse): SubmissionsOverview => ({
  ...dto,
  queue: dto.queue.map(toSubmissionRow),
});

export const toSubmissionDetail = (dto: SubmissionDetailResponse): SubmissionDetail => ({
  ...dto,
  status: status(dto.id, dto.status),
  assignment: {
    ...dto.assignment,
    submissionType: submissionType("assignment", dto.assignment.id, dto.assignment.submissionType),
  },
  messages: dto.messages.map((message) => ({
    ...message,
    authorRole: narrowed(
      "submission_message",
      message.id,
      "authorRole",
      message.authorRole,
      MESSAGE_AUTHOR_ROLES,
      "faculty",
    ),
  })),
});
