import { MetricBarList } from "@/components/admin/analytics/metric-bar-list";
import { Card, CardHeader } from "@/components/ui/card";
import type { MetricRow } from "@/lib/types/analytics";

/**
 * "Module Completion Heatmap" — Figma 12489:92957.
 *
 * IT IS NOT A HEATMAP. It is the same horizontal bar list as Pathway
 * Performance, built from the same component, with no grid of tinted cells
 * anywhere. Built as drawn; the name is raised with the designer rather than
 * quietly corrected, because renaming a card is the designer's call.
 *
 * The comp also drew a slider here, hidden (`12489:92966`) — a discarded
 * variant, so not built.
 */
export function ModuleCompletionCard({ rows }: { rows: MetricRow[] }) {
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader
        title="Module Completion Heatmap"
        description="Module completion percentages showing where self-paced learners abandon courseware."
        divider
      />
      <MetricBarList rows={rows} suffix="% completion" />
    </Card>
  );
}
