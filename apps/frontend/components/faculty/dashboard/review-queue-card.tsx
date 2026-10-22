import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { relativeAge } from "@/lib/admin-display";
import type { ReviewQueueItem } from "@/lib/types/faculty-dashboard";

/**
 * "Active Submission Review Queue" — Figma 13728:147523: the oldest work
 * waiting on this faculty member, newest first.
 *
 * The header badge counts every pending submission (`pendingReviews`), not the rows
 * shown — the comp draws five rows under "20 pending".
 *
 * Review and View all are drawn and disabled: there is no submission screen to
 * open yet, and no submissions table behind this list.
 */
export function ReviewQueueCard({
  items,
  pendingReviews,
}: {
  items: ReviewQueueItem[];
  pendingReviews: number;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Active Submission Review Queue"
        badge={
          <Badge tone="yellow" dot>
            {pendingReviews} pending
          </Badge>
        }
        actions={
          <Button variant="link" size="inline" disabled>
            View all
          </Button>
        }
        divider
      />
      {/* Every row carries its rule, the last one included — the comp closes
          the list with a divider rather than ending on the final row. */}
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-4 border-b border-gray-100 pb-4"
          >
            <div className="flex min-w-0 flex-col gap-2">
              <p className="truncate text-base text-gray-600">{item.title}</p>
              <p className="text-xs font-medium text-gray-400">
                Submitted by: {item.learner} • {item.country}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs font-medium whitespace-nowrap text-gray-500">
                {relativeAge(item.submittedAt)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled
                // The comp's row button is 36px (py-2 on a 20px line), between
                // the `sm` and `icon-sm` heights.
                className="h-9 px-3.5"
                aria-label={`Review ${item.title}`}
              >
                Review
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
