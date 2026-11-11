import { notFound } from "next/navigation";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SubmissionLearnerCard } from "@/components/faculty/submission/learner-card";
import { ReviewForm } from "@/components/faculty/submission/review-form";
import { SnapshotCard } from "@/components/faculty/submission/snapshot-card";
import { ThreadCard } from "@/components/faculty/submission/thread-card";
import {
  AssignmentPromptCard,
  LearnerSubmissionCard,
} from "@/components/faculty/submission/work-cards";
import { LoadError } from "@/components/ui/load-error";
import { ageOf, firstName } from "@/lib/admin-display";
import { getMySubmission } from "@/lib/api/faculty";
import { isUuid } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { SubmissionDetail } from "@/lib/types/submissions";
import { SUBMISSION_STATUS } from "@/lib/validation/submission-options";

export const metadata = { title: "Review Submission" };

const PATH = "/dashboard/submissions";
const BACK = { href: PATH, label: "Back" };

/**
 * Why the form is read-only — `null` while the submission is pending.
 * "Marked complete by Josh Joshua 2 days ago." / "Locked on 28 Oct."
 */
function decidedReason({ status, reviewerName, reviewedAt }: SubmissionDetail) {
  if (status === "pending") return null;
  const by = reviewerName ? ` by ${reviewerName}` : "";
  // Past a week the age is a date: "by X on 28 Oct", not "by X 28 Oct".
  const age = reviewedAt ? ageOf(reviewedAt) : null;
  const when = !age ? "" : age.kind === "relative" ? ` ${age.phrase}` : ` on ${age.label}`;
  return `${SUBMISSION_STATUS[status].decided}${by}${when}.`;
}

/**
 * Review Submission — Figma 13728:165786, from `GET /faculty/submissions/{id}`:
 * one learner's submission in one of the caller's cohorts, scored against its
 * rubric and returned from Return Feedback (`reviewSubmission`).
 *
 * Left: the learner card, the prompt, the answer with its links, the thread.
 * Right: the rubric and Return Feedback (one client form) and the Learner
 * Snapshot. Once a review is saved the page re-renders read-only with the new
 * status, the saved scores and the feedback in the thread.
 *
 * Someone else's submission is the API's 404 and `notFound()` here, like a
 * missing id; a malformed id is a 404 before any request.
 *
 * Not built: the Grade Submission banner's illustration (decoration with no
 * asset in the repo), Attached Files (links only), Message, and a thread reply
 * (see the cards).
 */
export default async function ReviewSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [, submission] = await Promise.all([
    requireFaculty(),
    getMySubmission(id).catch(() => undefined),
  ]);

  if (submission === null) notFound();
  if (submission === undefined) {
    return (
      <FacultyShell pathname={PATH} back={BACK}>
        <LoadError what="this submission" />
      </FacultyShell>
    );
  }

  return (
    <FacultyShell pathname={PATH} back={BACK}>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-display-xs font-semibold text-gray-900">
          Review Submission
        </h1>
        <p className="text-sm text-gray-900">Score work against the rubric and return feedback</p>
      </div>

      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex min-w-0 flex-col gap-6">
          <SubmissionLearnerCard submission={submission} />
          <AssignmentPromptCard assignment={submission.assignment} />
          <LearnerSubmissionCard submission={submission} />
          <ThreadCard messages={submission.messages} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {/* The comp's banner, without its illustration (no asset in the repo). */}
          <div
            className={cn(
              "flex h-20 items-center rounded-xl px-6",
              "bg-linear-to-r from-secondary-800 to-secondary-500",
            )}
          >
            <h2 className="text-xl font-semibold text-white">Grade Submission</h2>
          </div>
          <ReviewForm
            submissionId={submission.id}
            learnerFirstName={firstName(submission.learner.name)}
            criteria={submission.criteria}
            attempt={submission.attempt}
            maxAttempts={submission.assignment.maxAttempts}
            blockedReason={decidedReason(submission)}
          />
          <SnapshotCard
            progress={submission.learner.progress}
            recentScores={submission.recentScores}
          />
        </div>
      </div>
    </FacultyShell>
  );
}
