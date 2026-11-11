import type {
  SubmissionAssignmentResponse,
  SubmissionDetailResponse,
  SubmissionMessageResponse,
  SubmissionPageResponse,
  SubmissionRow,
  SubmissionsOverviewResponse,
} from "@builders-lms/api-types";
import type {
  MessageAuthorRole,
  SubmissionStatus,
  SubmissionType,
} from "@/lib/validation/submission-options";

/**
 * The Submissions responses with their vocabularies narrowed. The wire carries
 * `status`, `submissionType` and `authorRole` as plain strings — the backend
 * constrains them with CHECKs, which ts-rs cannot express — so the mappers in
 * `lib/api/submissions.ts` narrow them once, and nothing downstream indexes a
 * label map with an unchecked string.
 */

export type SubmissionQueueRow = Omit<SubmissionRow, "status" | "submissionType"> & {
  status: SubmissionStatus;
  submissionType: SubmissionType;
};

export type SubmissionQueuePage = Omit<SubmissionPageResponse, "rows"> & {
  rows: SubmissionQueueRow[];
};

export type SubmissionsOverview = Omit<SubmissionsOverviewResponse, "queue"> & {
  queue: SubmissionQueueRow[];
};

export type SubmissionMessage = Omit<SubmissionMessageResponse, "authorRole"> & {
  authorRole: MessageAuthorRole;
};

export type SubmissionDetail = Omit<
  SubmissionDetailResponse,
  "status" | "assignment" | "messages"
> & {
  status: SubmissionStatus;
  assignment: Omit<SubmissionAssignmentResponse, "submissionType"> & {
    submissionType: SubmissionType;
  };
  messages: SubmissionMessage[];
};

/** The queue's filters, as the list endpoint takes them; absent is no filter (and page 1). */
export interface SubmissionFilters {
  cohort?: string;
  status?: SubmissionStatus;
  q?: string;
  enrolment?: string;
  page?: number;
}
