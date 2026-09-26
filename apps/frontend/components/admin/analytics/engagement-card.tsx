import { EngagementChart } from "@/components/admin/analytics/engagement-chart";
import { ChevronDown } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import type { EngagementMonth } from "@/lib/types/analytics";
import { ACTIVE_RANGE, CHART_SERIES } from "@/lib/validation/analytics-options";

/**
 * "LMS Platform Engagement" — Figma 12489:92524.
 *
 * The card's own "Last 7 days" dropdown duplicates the page-level range tabs
 * with no stated precedence, and the card plots a Jan-Dec month axis while both
 * controls say "Last 7 days" — three incompatible granularities in one card.
 * Rendered as drawn and disabled, and raised with the designer.
 */
export function EngagementCard({ data }: { data: EngagementMonth[] }) {
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader
        title="LMS Platform Engagement"
        description="Weekly active learners on the platform"
        actions={
          <Button variant="secondary" size="md" disabled className="gap-2">
            {ACTIVE_RANGE}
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

      <EngagementChart data={data} />
    </Card>
  );
}
