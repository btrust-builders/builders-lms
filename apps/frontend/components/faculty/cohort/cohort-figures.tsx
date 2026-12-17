import { FigureCard } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import { AVERAGE_PROGRESS_CAPTION, openSeats } from "@/lib/cohort-display";
import type { Cohort, CohortStats } from "@/lib/types/cohorts";
import type { CohortAttendanceResponse } from "@builders-lms/api-types";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * The faculty cohort detail's four tiles — Figma 13728:170109.
 *
 * Enrolled, Average Progress and Attendance are real. Attendance is the
 * cohort's most recent session with a register ("78%, Week 3 live session");
 * `attendance` is `null` when it could not be read (the repo's rule), and its
 * `latest` is `null` before any register. Submission Rate is drawn and says "Not tracked yet": a number on a
 * teacher's screen invites a decision, and its definition is not settled. The
 * comp's week-on-week deltas are left out — no past value is recorded to
 * compare against.
 */
export function CohortFigures({
  cohort,
  stats,
  attendance,
}: {
  cohort: Cohort;
  stats: CohortStats;
  attendance: CohortAttendanceResponse | null;
}) {
  const latest = attendance?.latest;
  const open = openSeats(cohort.capacityTotal, cohort.enrolled);
  return (
    <div className="grid grid-cols-4 gap-4">
      <FigureCard
        label="Enrolled Learners"
        value={String(cohort.enrolled)}
        caption={open === 0 ? "Full" : `${plural(open, "seat")} remaining`}
      />
      <FigureCard
        label="Average Progress"
        value={`${stats.averageProgress}%`}
        caption={AVERAGE_PROGRESS_CAPTION}
      />
      <FigureCard label="Submission Rate" value="—" caption={NOT_TRACKED} />
      <FigureCard
        label="Attendance"
        value={latest ? `${latest.percent}%` : "—"}
        caption={
          latest
            ? `Week ${latest.week} live session`
            : attendance
              ? "No register taken yet"
              : "Could not load"
        }
      />
    </div>
  );
}
