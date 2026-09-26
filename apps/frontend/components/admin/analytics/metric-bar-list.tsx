import { Badge } from "@/components/ui/badge";
import { ProgressBar } from "@/components/ui/progress-bar";
import { completionTone } from "@/lib/analytics-display";
import type { MetricRow } from "@/lib/types/analytics";

/**
 * A list of labelled completion bars — Pathway Performance (12489:92540) and
 * Module Completion (12489:92957).
 *
 * Shared by those two and ONLY those two: they are structurally identical, down
 * to the badge placement. Grade Distribution puts its count on the label line
 * with no badge, and Office Hour Attendance puts its value inline after the
 * bar; each of those is one instance of a different shape, so they keep their
 * own markup. What must not drift between all four — the colour ramp — is
 * pulled up into `completionTone` instead.
 *
 * The bar is driven by `percent`, never by the width drawn in the comp: those
 * miss their own labels by up to 8.6 points (23% drawn at 31.62%). Lesson 38.
 */
export function MetricBarList({
  rows,
  suffix = "%",
}: {
  rows: MetricRow[];
  /** What follows the number: "%" here, "% completion" on Module Completion. */
  suffix?: string;
}) {
  return (
    <ul className="flex flex-col gap-8">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-4">
            <p className="min-w-0 text-base text-gray-600">{row.label}</p>
            <Badge className="shrink-0">{`${row.percent}${suffix}`}</Badge>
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
