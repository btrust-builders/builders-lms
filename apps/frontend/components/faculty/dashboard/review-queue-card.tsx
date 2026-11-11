import { ReviewSubmissionLink } from "@/components/faculty/submission/review-submission-link";
import { FileAttachment02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadErrorMessage } from "@/components/ui/load-error";
import { relativeAge } from "@/lib/admin-display";
import { countryLabel } from "@/lib/data/countries";
import type { SubmissionsOverview } from "@/lib/types/submissions";

/**
 * "Active Submission Review Queue" — Figma 13728:147523 (dashboard) and
 * 13728:172181 (a cohort's Submissions tab), the same card: the five oldest
 * pending submissions, oldest first, from `GET /faculty/submissions/overview`.
 *
 * The header badge counts every pending submission, not the rows shown — the
 * comp draws five rows under "20 pending". Each row's Review opens the
 * submission; View all opens the queue, narrowed to the cohort on its tab.
 * `overview` is `null` when the read failed.
 */
export function ReviewQueueCard({
  overview,
  viewAllHref,
}: {
  overview: SubmissionsOverview | null;
  viewAllHref: string;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Active Submission Review Queue"
        badge={
          overview ? (
            <Badge tone="yellow" dot>
              {overview.pendingCount} pending
            </Badge>
          ) : undefined
        }
        actions={
          <ButtonLink href={viewAllHref} variant="link" size="inline">
            View all
          </ButtonLink>
        }
        divider
      />
      {!overview ? (
        <LoadErrorMessage what="the review queue" />
      ) : overview.queue.length === 0 ? (
        <EmptyState icon={FileAttachment02} message="Nothing is waiting for review." />
      ) : (
        // Every row carries its rule, the last one included — the comp closes
        // the list with a divider rather than ending on the final row.
        <ul className="flex flex-col gap-4">
          {overview.queue.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-4 border-b border-gray-100 pb-4"
            >
              <div className="flex min-w-0 flex-col gap-2">
                <p className="truncate text-base text-gray-600">{item.assignmentTitle}</p>
                <p className="text-xs font-medium text-gray-400">
                  Submitted by: {item.learner.name}
                  {item.learner.countryCode ? ` • ${countryLabel(item.learner.countryCode)}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-medium whitespace-nowrap text-gray-500">
                  {relativeAge(item.submittedAt)}
                </span>
                <ReviewSubmissionLink row={item} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
