import { GradeDistributionCard } from "@/components/admin/analytics/grade-distribution-card";
import { LearnerTableCard } from "@/components/admin/analytics/learner-table-card";
import { ModuleCompletionCard } from "@/components/admin/analytics/module-completion-card";
import { OfficeHoursCard } from "@/components/admin/analytics/office-hours-card";
import { SelfPacedTable } from "@/components/admin/analytics/self-paced-table";
import { Award01, CheckCircle, TrendDown01, Users01 } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { analyticsHref, shareOf } from "@/lib/analytics-display";
import {
  gradeDistribution,
  MODULE_COMPLETION,
  OFFICE_HOURS,
  selfPacedTab,
} from "@/lib/mock/analytics";

/** Self-Paced — Figma 12489:92890. */
export function SelfPacedTab({ page }: { page: number }) {
  const { stats, table } = selfPacedTab(page);

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Weekly Active self-paced"
          value={`${shareOf(stats.active, stats.size)}%`}
          icon={Users01}
          tone="blue"
          caption="Interacted in the last 7 days"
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
          caption="Inactive over 14 days"
        />
        <StatCard
          label="Check-In Rate"
          value={`${stats.averageProgress}%`}
          icon={CheckCircle}
          tone="blue"
          caption="Submitted scheduled checkpoints"
        />
        <StatCard
          label="Office Hours"
          value={`${OFFICE_HOURS[0].percent}%`}
          icon={Award01}
          tone="teal"
          caption="Attended at least one session"
        />
      </div>

      <div className="grid grid-cols-[727fr_360fr] items-start gap-4">
        <ModuleCompletionCard rows={MODULE_COMPLETION} />
        <div className="flex flex-col gap-4">
          {/* Programme-wide on both tabs, as the comp draws it — see
              `gradeDistribution`, which says so rather than leaving it to be
              inferred from the call site. */}
          <GradeDistributionCard buckets={gradeDistribution()} />
          <OfficeHoursCard rows={OFFICE_HOURS} />
        </div>
      </div>

      <LearnerTableCard
        id="self-paced-search"
        title="Self-Paced Learners"
        description="Complete database of enrolled self-paced learners. Search, filter by grades or submissions, and trigger flags."
        total={table.total}
        page={table.page}
        pages={table.pages}
        hrefFor={(p) => analyticsHref("self-paced", p)}
      >
        <SelfPacedTable rows={table.rows} />
      </LearnerTableCard>
    </>
  );
}
