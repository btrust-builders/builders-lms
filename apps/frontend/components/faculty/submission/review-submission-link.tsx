import { ButtonLink } from "@/components/ui/button";
import { submissionHref } from "@/lib/submission-display";
import type { SubmissionQueueRow } from "@/lib/types/submissions";

/**
 * A queue row's Review button, opening the submission — the Submission Queue
 * table and the dashboard's review queue draw the same one.
 */
export function ReviewSubmissionLink({ row }: { row: SubmissionQueueRow }) {
  return (
    <ButtonLink
      href={submissionHref(row.id)}
      variant="secondary"
      size="sm"
      // The comp's row button is 36px (py-2 on a 20px line), between the `sm`
      // and `icon-sm` heights.
      className="h-9 px-3.5"
      aria-label={`Review ${row.assignmentTitle} by ${row.learner.name}`}
    >
      Review
    </ButtonLink>
  );
}
