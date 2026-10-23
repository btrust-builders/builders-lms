import { Card, CardHeader } from "@/components/ui/card";
import { currentWeek, elapsedPercent, weekCount } from "@/lib/cohort-display";
import type { Cohort } from "@/lib/types/cohorts";
import { cn } from "@/lib/utils";

/**
 * "Cohort Timeline" — Figma 13728:170109: one step per week of the run, the
 * weeks behind filled, the current one ringed.
 *
 * Derived from the cohort's dates, not its curriculum: the comp numbers weeks
 * of the RUN ("Week 4 of 8 · 50% elapsed"), and the dates are what the run is.
 * Whether a week is live comes from the backend's `status`, as `currentWeek`
 * asks.
 */
export function WeekTimeline({ cohort }: { cohort: Cohort }) {
  const total = weekCount(cohort.startDate, cohort.endDate);
  const { now, description } = position(cohort, total);
  const weeks = Array.from({ length: total }, (_, i) => i + 1);

  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Cohort Timeline" description={description} divider />
      <ol className="flex gap-1.5" aria-label="Weeks of the cohort">
        {weeks.map((week) => {
          const current = week === now;
          return (
            <li key={week} className="flex min-w-0 flex-1 flex-col items-center gap-2">
              <span
                className={cn(
                  "h-2 w-full rounded-full",
                  week <= now ? "bg-secondary-500" : "bg-gray-200",
                  current && "ring-4 ring-secondary-100",
                )}
              />
              <span
                className={cn(
                  "text-xs",
                  current ? "font-semibold text-secondary-700" : "text-gray-500",
                )}
                aria-current={current ? "step" : undefined}
              >
                W{week}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/**
 * Where the run is: the current week (`0` before it starts, one past the end
 * once it has finished, so every step reads as behind it) and the header line.
 */
function position(cohort: Cohort, total: number): { now: number; description: string } {
  switch (cohort.status) {
    case "live": {
      const now = Math.min(total, currentWeek(cohort.startDate));
      const elapsed = elapsedPercent(cohort.startDate, cohort.endDate);
      return {
        now,
        description: `Week ${now} of ${total} · ${elapsed}% elapsed`,
      };
    }
    case "completed":
      return { now: total + 1, description: `Completed · ${total} weeks` };
    case "upcoming":
      return { now: 0, description: `Starts soon · ${total} weeks` };
  }
}
