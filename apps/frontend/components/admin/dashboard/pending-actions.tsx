import { NotTrackedCard } from "@/components/ui/not-tracked-card";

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
  return <NotTrackedCard title="Pending Actions" />;
}
