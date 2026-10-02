import { CheckCircle } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * "Pending Actions" — Figma 12489:71506.
 *
 * The comp's queue is flagged submissions, content to approve and
 * applications to review. None of those exist anywhere — no submissions, no
 * review workflow, no applications table — so the card says so rather than
 * listing invented rows, and the "N items" badge and the topbar's "N items
 * need your attention" pill go with them. Both return with a real queue.
 */
export function PendingActionsCard() {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Pending Actions" divider />
      <EmptyState icon={CheckCircle} message={NOT_TRACKED} />
    </Card>
  );
}
