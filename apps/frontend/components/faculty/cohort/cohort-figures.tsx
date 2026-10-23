import { FigureCard } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import { AVERAGE_PROGRESS_CAPTION, openSeats } from "@/lib/cohort-display";
import type { Cohort, CohortStats } from "@/lib/types/cohorts";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * The faculty cohort detail's four tiles — Figma 13728:170109.
 *
 * Enrolled and Average Progress are real. Submission Rate and Attendance are
 * drawn and say "Not tracked yet": there are no submissions or attendance
 * records anywhere, and a number on a teacher's screen invites a decision.
 * The comp's week-on-week deltas are left out for the same reason — no past
 * value is recorded to compare against.
 */
export function CohortFigures({ cohort, stats }: { cohort: Cohort; stats: CohortStats }) {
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
      <FigureCard label="Attendance" value="—" caption={NOT_TRACKED} />
    </div>
  );
}
