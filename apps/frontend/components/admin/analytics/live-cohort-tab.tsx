import { LearnerTableCard } from "@/components/admin/analytics/learner-table-card";
import { LiveCohortTable } from "@/components/admin/analytics/live-cohort-table";
import { Award01, BookOpen01, CheckCircle, Users01 } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { analyticsHref } from "@/lib/analytics-display";
import type { ModeAnalytics } from "@/lib/api/analytics";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

/**
 * Live Cohort — Figma 12489:92687, from `GET /analytics/learners?mode=live-cohort`.
 *
 * Attendance and submissions are recorded nowhere, so those two tiles say so
 * rather than relabelling another figure. The page served comes back clamped
 * from the server, so nothing here re-derives it.
 */
export function LiveCohortTab({ data }: { data: ModeAnalytics }) {
  const { stats, learners } = data;

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Cohort Size"
          value={stats.size.toLocaleString("en-US")}
          icon={Users01}
          tone="blue"
          caption="Live cohort enrolments"
        />
        <StatCard
          label="Live Attendance"
          value="—"
          icon={CheckCircle}
          tone="green"
          caption={NOT_TRACKED}
        />
        <StatCard
          label="Submission Rate"
          value="—"
          icon={BookOpen01}
          tone="blue"
          caption={NOT_TRACKED}
        />
        <StatCard
          label="Cohort Average"
          value={`${stats.averageProgress}%`}
          icon={Award01}
          tone="teal"
          caption="Mean progress"
        />
      </div>

      <LearnerTableCard
        id="live-cohort-search"
        title="Cohort Learners"
        description="Complete database of enrolled live cohort members. Search, filter by grades or submissions, and trigger flags."
        total={learners.total}
        page={learners.page}
        pages={learners.totalPages}
        hrefFor={(p) => analyticsHref("live", p)}
      >
        <LiveCohortTable rows={learners.learners} />
      </LearnerTableCard>
    </>
  );
}
