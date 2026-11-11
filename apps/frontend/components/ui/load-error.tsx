import { AlertTriangle } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * "Could not load {what}. Refresh to try again." — the message alone, for a
 * card that keeps its own header and puts this in its body (the review queue).
 */
export function LoadErrorMessage({ what }: { what: string }) {
  return <EmptyState icon={AlertTriangle} message={`Could not load ${what}. Refresh to try again.`} />;
}

/**
 * A card in place of a section whose read failed — the faculty Analytics,
 * Submissions and Review Submission pages.
 */
export function LoadError({ what }: { what: string }) {
  return (
    <Card className="p-6">
      <LoadErrorMessage what={what} />
    </Card>
  );
}
