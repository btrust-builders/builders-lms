import { GradeDistributionCard } from "@/components/admin/analytics/grade-distribution-card";
import { LearnerTableCard } from "@/components/admin/analytics/learner-table-card";
import { ModuleCompletionCard } from "@/components/admin/analytics/module-completion-card";
import { OfficeHoursCard } from "@/components/admin/analytics/office-hours-card";
import { SelfPacedTable } from "@/components/admin/analytics/self-paced-table";
import { Award01, CheckCircle, TrendDown01, Users01 } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { analyticsHref, shareOf } from "@/lib/analytics-display";
import type { ModeAnalytics } from "@/lib/api/analytics";
import type { GradeBucket } from "@/lib/types/analytics";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * Self-Paced — Figma 12489:92890, from `GET /analytics/learners?mode=self-paced`.
 *
 * `buckets` is programme-wide, as the comp draws it — the Overview's, and
 * `null` when that could not be fetched. Activity, check-ins and office-hour
 * attendance are recorded nowhere, so those tiles say so.
 */
export function SelfPacedTab({
  data,
  buckets,
}: {
  data: ModeAnalytics;
  buckets: GradeBucket[] | null;
}) {
  const { stats, learners } = data;

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Weekly Active self-paced"
          value="—"
          icon={Users01}
          tone="blue"
          caption={NOT_TRACKED}
        />
        <StatCard
          label="Syllabus Drop-off"
          value={`${shareOf(stats.atRisk, stats.size)}%`}
          icon={TrendDown01}
          // The comp gives this a GREEN chip and a downward glyph, which reads
          // as "drop-off is good". The tint is positional on this board (card
          // two of four is always green), not semantic — red, since a rising
          // drop-off is the bad direction. Raised with the designer.
          tone="red"
          // The comp says "Inactive over 14 days", which nothing measures; this
          // is the dropout-risk share every other screen counts.
          caption="At risk or behind"
        />
        <StatCard
          label="Check-In Rate"
          value="—"
          icon={CheckCircle}
          tone="blue"
          caption={NOT_TRACKED}
        />
        <StatCard
          label="Office Hours"
          value="—"
          icon={Award01}
          tone="teal"
          caption={NOT_TRACKED}
        />
      </div>

      <div className="grid grid-cols-[727fr_360fr] items-start gap-4">
        <ModuleCompletionCard />
        <div className="flex flex-col gap-4">
          {buckets ? <GradeDistributionCard buckets={buckets} /> : null}
          <OfficeHoursCard />
        </div>
      </div>

      <LearnerTableCard
        id="self-paced-search"
        title="Self-Paced Learners"
        description="Complete database of enrolled self-paced learners. Search, filter by grades or submissions, and trigger flags."
        total={learners.total}
        page={learners.page}
        pages={learners.totalPages}
        hrefFor={(p) => analyticsHref("self-paced", p)}
      >
        <SelfPacedTable rows={learners.learners} />
      </LearnerTableCard>
    </>
  );
}
