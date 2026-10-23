import { CheckCircle, type IconProps } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * A card the design draws whose data the product does not record yet — the
 * admin dashboard's Pending Actions, the faculty cohort's Cohort Health and
 * week table. It says so rather than listing invented rows, and keeps its
 * place in the layout so the page does not reflow when the data arrives.
 */
export function NotTrackedCard({
  title,
  icon = CheckCircle,
  className,
}: {
  title: string;
  icon?: React.ComponentType<IconProps>;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-4 p-6", className)}>
      <CardHeader title={title} divider />
      <EmptyState icon={icon} message={NOT_TRACKED} />
    </Card>
  );
}
