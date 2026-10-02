import { BarChartSquare02 } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * "Module Completion Heatmap" — Figma 12489:92957.
 *
 * Nothing records a learner finishing a module — only an enrolment's overall
 * progress — so the card says so rather than drawing bars someone chose. It
 * comes back as the comp's bar list (not a heatmap, whatever the title says;
 * raised with the designer) once per-module completion is recorded.
 */
export function ModuleCompletionCard() {
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader
        title="Module Completion Heatmap"
        description="Module completion percentages showing where self-paced learners abandon courseware."
        divider
      />
      <EmptyState icon={BarChartSquare02} message={NOT_TRACKED} />
    </Card>
  );
}
