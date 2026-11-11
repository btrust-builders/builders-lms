import type { BadgeTone } from "@/components/ui/badge";
import { oneOf } from "@/lib/validation/pathway-options";
import type { ReviewDecision } from "@builders-lms/api-types";

/**
 * The Submissions vocabulary — Figma 13728:148191 (the queue) and 13728:165786
 * (Review Submission).
 *
 * zod-free and fixture-free, like the other `*-options` modules: the review
 * form is a client component and reads the scores and decisions from here
 * (lessons 40 and 71). The zod schema lives in `submissions.ts` and only the
 * server action imports it.
 */

/** Mirrors `SUBMISSION_STATUSES` in `models/submission.rs` and `submissions_status_valid`. */
export const SUBMISSION_STATUSES = ["pending", "reviewed", "resubmit", "locked"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

/**
 * The status pill's words and tone, and what the review page says once a
 * submission is no longer pending (`decided`; a pending one has none) — one
 * map, so a status cannot gain a label without a tone or a sentence (lesson 56).
 */
export const SUBMISSION_STATUS = {
  pending: { label: "Pending", tone: "yellow" },
  reviewed: { label: "Reviewed", tone: "green", decided: "Marked complete" },
  resubmit: { label: "Resubmit", tone: "red", decided: "Returned for resubmission" },
  locked: { label: "Locked", tone: "gray", decided: "Locked" },
} as const satisfies Record<SubmissionStatus, { label: string; tone: BadgeTone; decided?: string }>;

/** The queue's "Filter" select; `""` is no filter. */
export const SUBMISSION_STATUS_FILTER_OPTIONS = [
  { value: "", label: "All statuses" },
  ...SUBMISSION_STATUSES.map((status) => ({
    value: status,
    label: SUBMISSION_STATUS[status].label,
  })),
];

/** `?status=` narrowed: anything that is not a status is no filter. */
export const asSubmissionStatusFilter = (value: string | undefined) =>
  oneOf(value, SUBMISSION_STATUSES, undefined);

/** Mirrors `SUBMISSION_TYPES` and `assignments_type_valid`. */
export const SUBMISSION_TYPES = ["written", "github", "link"] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

/** The comp spells it both "Github" and "GitHub"; the brand's spelling wins. */
export const SUBMISSION_TYPE_LABELS: Record<SubmissionType, string> = {
  written: "Written",
  github: "GitHub",
  link: "Link",
};

/** Mirrors `MAX_CRITERION_SCORE`: every criterion is scored 1 to this. */
export const MAX_CRITERION_SCORE = 5;

/** The segments of one criterion's selector, 1 to `MAX_CRITERION_SCORE`. */
export const CRITERION_SCORES = Array.from({ length: MAX_CRITERION_SCORE }, (_, i) => i + 1);

/** The three Return Feedback buttons' decisions, as `ReviewDecision` on the wire. */
export const REVIEW_DECISIONS = [
  "complete",
  "resubmit",
  "lock",
] as const satisfies readonly ReviewDecision[];

/** The thread's author pill. Mirrors `submission_messages_role_valid`. */
export const MESSAGE_AUTHOR_ROLES = ["faculty", "learner"] as const;
export type MessageAuthorRole = (typeof MESSAGE_AUTHOR_ROLES)[number];
export const MESSAGE_AUTHOR_LABELS: Record<MessageAuthorRole, string> = {
  faculty: "Faculty",
  learner: "Learner",
};
