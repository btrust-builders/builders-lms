import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { scoreLabel, weekShortLabel } from "@/lib/submission-display";
import type { SubmissionDetail } from "@/lib/types/submissions";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/** The two figures the comp draws with no rule or record behind them. */
const UNTRACKED = ["On-time submissions", "Attendance"] as const;

/**
 * Learner Snapshot — Figma 13728:165786. Real: the enrolment's pathway
 * progress and Recent Scores — one tile per week, as drawn: the mean rubric
 * total of the learner's latest attempt at each scored assignment that week
 * ("-" until one is fully scored), with the week's assignments named on hover.
 * Not tracked: On-time submissions and Attendance — neither has a rule or a
 * record behind it, so they say so rather than show a bar.
 */
export function SnapshotCard({
  progress,
  recentScores,
}: {
  progress: number;
  recentScores: SubmissionDetail["recentScores"];
}) {
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader title="Learner Snapshot" divider />
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-base text-gray-600">Pathway progress</span>
          <Badge>{progress}%</Badge>
        </div>
        <ProgressBar value={progress} label="Pathway progress" />
      </div>
      {UNTRACKED.map((label) => (
        <div key={label} className="flex items-center justify-between gap-2">
          <span className="text-base text-gray-600">{label}</span>
          <span className="text-xs text-gray-400">{NOT_TRACKED}</span>
        </div>
      ))}
      <div className="flex flex-col gap-3 border-t border-gray-200 pt-6">
        <h3 className="text-base text-gray-600">Recent Scores</h3>
        {recentScores.length === 0 ? (
          <p className="text-sm text-gray-400">Nothing scored yet.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {recentScores.map((week) => (
              <li
                key={week.weekNumber}
                title={week.assignmentTitles.join(", ")}
                className="relative flex flex-col items-center gap-1 rounded-lg bg-gray-50 py-3"
              >
                <span className="text-xs text-gray-500">{weekShortLabel(week.weekNumber)}</span>
                <span className="text-base font-semibold text-gray-900">
                  {scoreLabel(week.average, week.max)}
                </span>
                <span className="sr-only">{week.assignmentTitles.join(", ")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
