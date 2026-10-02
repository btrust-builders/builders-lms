import { Calendar } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * "Office Hour Attendance" — Figma 12489:93044.
 *
 * Office-hours events exist; who attended them is recorded nowhere, so the
 * card says so rather than drawing three weeks of chosen percentages.
 */
export function OfficeHoursCard() {
  return (
    <Card className="flex flex-col gap-6 px-6 py-8 shadow-xs">
      <CardHeader title="Office Hour Attendance" />
      <EmptyState icon={Calendar} message={NOT_TRACKED} />
    </Card>
  );
}
