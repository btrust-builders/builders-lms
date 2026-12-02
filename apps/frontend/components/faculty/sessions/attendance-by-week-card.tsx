import { BarChartSquare02 } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AttendanceWeekResponse, ProfileCohortResponse } from "@builders-lms/api-types";
import { cn } from "@/lib/utils";

/** The comp draws four bars with their figures; past this many the figures move to the bars' names. */
const LABELLED_BARS = 8;

/** A 100% bar's height in px, inside the 140px plot: less when a figure sits above it. */
const FULL_BAR = { labelled: 100, bare: 120 };

/**
 * "Attendance by Week" — Figma 13728:165533: one bar per week of the cohort
 * that has begun, its height the week's attendance (present over every place
 * in its sessions with a register), "–" while none of them has one.
 *
 * Plain markup rather than an SVG: bars and labels are boxes, and a list gives
 * each bar its own accessible name ("Week 3: 75%"). With more weeks than
 * `LABELLED_BARS` the figures above the bars would collide, so they are left
 * to that name and the bar's tooltip; the axis drops its "W".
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
  const full = labelled ? FULL_BAR.labelled : FULL_BAR.bare;
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Attendance by Week" description={cohort?.title} divider />
      {weeks.length === 0 ? (
        <EmptyState icon={BarChartSquare02} message="No sessions held yet" />
      ) : (
        <div className="flex flex-col gap-2">
          <ul aria-label="Attendance by week" className="flex h-[140px] items-end gap-2 border-b border-gray-100">
            {weeks.map(({ week, percent }) => {
              const figure = percent === null ? "–" : `${percent}%`;
              return (
                <li
                  key={week}
                  title={`Week ${week}: ${percent === null ? "no register yet" : figure}`}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                >
                  <span className="sr-only">
                    Week {week}: {percent === null ? "no register yet" : figure}
                  </span>
                  {labelled || percent === null ? (
                    <span aria-hidden className="text-xs text-gray-600">
                      {figure}
                    </span>
                  ) : null}
                  {percent === null ? null : (
                    <div
                      aria-hidden
                      className={cn("w-full max-w-16 bg-secondary-600", labelled ? "rounded-t-md" : "rounded-t-sm")}
                      // At least 1px, so a 0% week still shows it was logged.
                      style={{ height: `${Math.max(1, (full * percent) / 100)}px` }}
                    />
                  )}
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
