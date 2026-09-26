import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { completionTone } from "@/lib/analytics-display";
import type { MetricRow } from "@/lib/types/analytics";

/**
 * "Office Hour Attendance" — Figma 12489:93044.
 *
 * The one card that puts its value INLINE after the bar rather than up on the
 * label line, which is why it is not `MetricBarList`. Seeded: nothing in the
 * app records session attendance.
 *
 * Three weeks with no fourth and no scroll, as drawn.
 */
export function OfficeHoursCard({ rows }: { rows: MetricRow[] }) {
  return (
    <Card className="flex flex-col gap-6 px-6 py-8 shadow-xs">
      <CardHeader title="Office Hour Attendance" />
      <ul className="flex flex-col gap-4">
        {rows.map((row) => (
          <li key={row.key} className="flex flex-col gap-2">
            <p className="text-sm text-gray-600">{row.label}</p>
            <div className="flex items-center gap-3">
              <ProgressBar
                value={row.percent}
                label={`${row.label} attendance`}
                className="min-w-0 flex-1"
                barClassName={completionTone(row.percent)}
              />
              <span className="shrink-0 text-sm font-medium text-gray-700">{row.percent}%</span>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
