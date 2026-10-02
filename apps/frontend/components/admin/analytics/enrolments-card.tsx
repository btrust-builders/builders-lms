import { EnrolmentsChart } from "@/components/admin/analytics/enrolments-chart";
import { ChevronDown } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import type { EnrolmentMonth } from "@/lib/types/analytics";
import { CHART_SERIES } from "@/lib/validation/analytics-options";

/**
 * "LMS Platform Engagement" — Figma 12489:92524 — as "Enrolments".
 *
 * The comp plots weekly active learners, which nothing records; renamed to
 * what it now counts rather than keeping a title the bars do not mean. Its
 * own dropdown duplicates the page-level range tabs with no stated
 * precedence; drawn and disabled, reading the window it actually shows.
 * Raised with the designer.
 */
export function EnrolmentsCard({ data }: { data: EnrolmentMonth[] }) {
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader
        title="Enrolments"
        description="New enrolments per month, by engagement mode"
        actions={
          <Button variant="secondary" size="md" disabled className="gap-2">
            Last 12 months
            <ChevronDown className="size-5" />
          </Button>
        }
      />

      <ul className="flex items-center gap-6">
        {CHART_SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1 text-sm text-gray-600">
            <span aria-hidden="true" className={`size-2.5 rounded-full ${series.dot}`} />
            {series.label}
          </li>
        ))}
      </ul>

      <EnrolmentsChart data={data} />
    </Card>
  );
}
