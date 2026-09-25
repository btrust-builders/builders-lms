import { FigureCard } from "@/components/ui/stat-card";
import type { CohortStats } from "@/lib/types/cohorts";

/**
 * The five figure tiles on the cohort detail page — Figma 12489:90473.
 *
 * Five across the 1111 column: (1111 - 4x16) / 5 = 209.4, and the comp says
 * 209, so `grid-cols-5 gap-4` is the drawn geometry with no new primitive.
 * `FigureCard` is the same plain tile the pathway header uses.
 */
export function CohortStatsRow({
  stats,
  facultyCount,
}: {
  stats: CohortStats;
  facultyCount: number;
}) {
  return (
    <div className="grid grid-cols-5 gap-4">
      <FigureCard
        label="Total Learners"
        value={String(stats.totalLearners)}
        caption={`out of ${stats.capacity}`}
      />
      <FigureCard label="Faculty" value={String(facultyCount)} />
      <FigureCard label="Completion Rate" value={`${stats.completionRate}%`} />
      <FigureCard
        label="Dropout Risk"
        value={String(stats.dropoutRisk)}
        caption="learners at risk"
        captionTone="danger"
      />
      <FigureCard
        label="Suspended Learners"
        value={String(stats.suspendedLearners)}
        valueTone="danger"
      />
    </div>
  );
}
