import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { completionTone } from "@/lib/analytics-display";
import type { MetricRow } from "@/lib/types/analytics";

/**
 * A list of labelled progress bars — Pathway Performance (12489:92540), and
 * Module Completion (12489:92957) again once per-module completion is
 * recorded: the two are structurally identical, down to the badge placement.
 *
 * The bar is driven by `percent`, never by the width drawn in the comp: those
 * miss their own labels by up to 8.6 points (23% drawn at 31.62%). Lesson 38.
 * The colour ramp is `completionTone`, shared with every other bar.
 */
export function MetricBarList({ rows }: { rows: MetricRow[] }) {
  return (
    <ul className="flex flex-col gap-8">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 text-base text-gray-600">{row.label}</p>
            <Badge className="shrink-0">{row.percent}%</Badge>
          </div>
          <ProgressBar
            value={row.percent}
            label={row.label}
            barClassName={completionTone(row.percent)}
          />
        </li>
      ))}
    </ul>
  );
}
