import { MetricBarList } from "@/components/admin/analytics/metric-bar-list";
import { Card, CardHeader } from "@/components/ui/card";
import type { MetricRow } from "@/lib/types/analytics";
import { COMPLETION_THRESHOLD } from "@/lib/validation/analytics-options";

/**
 * "Pathway Performance" — Figma 12489:92540.
 *
 * THE SLIDER. The comp draws a two-thumb RANGE slider labelled "Adjust Target
 * Line", with its left thumb pinned at the minimum. A target line is one value,
 * not an interval, so the second thumb is a leftover from a range component and
 * this draws one. The comp's fill also sits at literally 75% of a track
 * labelled 58%-90%, where the value 75 would sit at 53% of it — the geometry
 * contradicts the "Threshold: 75%" printed directly above. The number wins
 * (lesson 38) and the thumb is positioned from it.
 *
 * It is `disabled`: nothing persists a threshold, and a live-looking control
 * that discards its own input is worse than one that says it is unavailable.
 * The threshold itself is `COMPLETION_THRESHOLD`, which is also what
 * `completionTone` colours the bars from, so the line and the bars agree.
 */
const MIN = 58;
const MAX = 90;

export function PathwayPerformanceCard({ rows }: { rows: MetricRow[] }) {
  const thumbAt = ((COMPLETION_THRESHOLD - MIN) / (MAX - MIN)) * 100;

  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader
        title="Pathway Performance"
        // The comp says "Completion Rate"; the bars are mean progress per
        // pathway, so the caption says that.
        description="Average progress"
        divider
        actions={
          <p className="text-sm text-gray-500">
            Threshold: <span className="text-gray-900">{COMPLETION_THRESHOLD}%</span>
          </p>
        }
      />

      <div className="flex flex-col gap-2">
        <div
          role="slider"
          aria-label="Adjust target line"
          aria-valuenow={COMPLETION_THRESHOLD}
          aria-valuemin={MIN}
          aria-valuemax={MAX}
          aria-disabled="true"
          className="relative h-6 cursor-not-allowed"
        >
          <div className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded bg-gray-200">
            <div
              className="h-full rounded bg-secondary-500"
              style={{ width: `${thumbAt}%` }}
            />
          </div>
          <span
            aria-hidden="true"
            // Shadow/md appears exactly once in the band, on this thumb.
            // Declaring `--shadow-md` would override Tailwind v4's own ramp
            // project-wide (the session-4 `shadow-lg` trap), so it is arbitrary.
            className="absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-secondary-500 bg-white shadow-[0_2px_4px_-2px_rgb(0_0_0/0.06),0_4px_8px_-2px_rgb(0_0_0/0.1)]"
            style={{ left: `${thumbAt}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{MIN}%</span>
          <span>Adjust Target Line</span>
          <span>{MAX}%</span>
        </div>
      </div>

      <MetricBarList rows={rows} />
    </Card>
  );
}
