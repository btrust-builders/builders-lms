import { BarChartSquare02 } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AttendanceWeekResponse, ProfileCohortResponse } from "@builders-lms/api-types";

/** The comp draws four bars with their figures; past this many the figures move to the bars' names. */
const LABELLED_BARS = 8;

/**
 * "Attendance by Week" — Figma 13728:165533: one bar per week of the cohort
 * that has begun, its height the week's attendance (present over every place
 * in its sessions with a register), "–" while none of them has one.
 *
 * Plain markup rather than an SVG: bars and labels are boxes, and a list gives
 * each bar its own accessible name ("Week 3: 75%"). Each bar is a percentage
 * of its track — the plot's height less the figure above it — so the scale
 * follows the plot. With more weeks than `LABELLED_BARS` the figures would
 * collide, so they are left to that name and the bar's tooltip; the axis drops
 * its "W".
 *
 * `cohort` is the one the API charted — named under the title, because the
 * index spans cohorts and the chart describes only one.
 */
export function AttendanceByWeekCard({
  weeks,
  cohort,
}: {
  weeks: AttendanceWeekResponse[];
  cohort: ProfileCohortResponse | null;
}) {
  const labelled = weeks.length <= LABELLED_BARS;
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Attendance by Week" description={cohort?.title} divider />
      {weeks.length === 0 ? (
        <EmptyState icon={BarChartSquare02} message="No sessions held yet" />
      ) : (
        <div className="flex flex-col gap-2">
          <ul
            aria-label="Attendance by week"
            className="flex h-[140px] items-end gap-2 border-b border-gray-100"
          >
            {weeks.map(({ week, percent }) => {
              const figure = percent === null ? "–" : `${percent}%`;
              const name = `Week ${week}: ${percent === null ? "no register yet" : figure}`;
              return (
                <li
                  key={week}
                  title={name}
                  className="flex h-full min-w-0 flex-1 flex-col items-center gap-1"
                >
                  <span className="sr-only">{name}</span>
                  {labelled || percent === null ? (
                    <span aria-hidden className="text-xs text-gray-600">
                      {figure}
                    </span>
                  ) : null}
                  <div aria-hidden className="flex w-full flex-1 items-end justify-center">
                    {percent === null ? null : (
                      <div
                        className="w-full max-w-16 rounded-t-md bg-secondary-600"
                        // At least 1%, so a 0% week still shows it was logged.
                        style={{ height: `${Math.max(1, percent)}%` }}
                      />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div aria-hidden className="flex gap-2">
            {weeks.map(({ week }) => (
              <span key={week} className="min-w-0 flex-1 text-center text-xs text-gray-600">
                {labelled ? `W${week}` : week}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
