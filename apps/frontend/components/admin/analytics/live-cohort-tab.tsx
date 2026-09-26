import { LearnerTableCard } from "@/components/admin/analytics/learner-table-card";
import { LiveCohortTable } from "@/components/admin/analytics/live-cohort-table";
import { Award01, BookOpen01, CheckCircle, Users01 } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { analyticsHref, shareOf } from "@/lib/analytics-display";
import { liveCohortTab } from "@/lib/mock/analytics";

/**
 * Live Cohort — Figma 12489:92687.
 *
 * `liveCohortTab` builds the roster ONCE and returns the stats and the page
 * together; the page it serves comes back clamped, so nothing here re-derives
 * it. That is also the shape of the endpoint this becomes.
 */
export function LiveCohortTab({ page }: { page: number }) {
  const { stats, table } = liveCohortTab(page);

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Cohort Size"
          value={stats.size.toLocaleString("en-US")}
          icon={Users01}
          tone="blue"
          caption="Live students in syllabus"
        />
        <StatCard
          label="Live Attendance"
          value={`${shareOf(stats.active, stats.size)}%`}
          icon={CheckCircle}
          tone="green"
          caption="Joined live cycle session"
        />
        <StatCard
          label="Submission Rate"
          value={`${stats.averageProgress}%`}
          icon={BookOpen01}
          tone="blue"
          caption="Across all live pathways"
        />
        <StatCard
          label="Cohort Average"
          value={`${stats.averageProgress}%`}
          icon={Award01}
          tone="teal"
          caption="Mean grading index"
        />
      </div>

      <LearnerTableCard
        id="live-cohort-search"
        title="Cohort Learners"
        description="Complete database of enrolled live cohort members. Search, filter by grades or submissions, and trigger flags."
        total={table.total}
        page={table.page}
        pages={table.pages}
        hrefFor={(p) => analyticsHref("live", p)}
      >
        <LiveCohortTable rows={table.rows} />
      </LearnerTableCard>
    </>
  );
}
