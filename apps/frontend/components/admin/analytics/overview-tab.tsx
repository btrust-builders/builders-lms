import { AtRiskCard } from "@/components/admin/analytics/at-risk-card";
import { EngagementCard } from "@/components/admin/analytics/engagement-card";
import { GradeDistributionCard } from "@/components/admin/analytics/grade-distribution-card";
import { PathwayPerformanceCard } from "@/components/admin/analytics/pathway-performance-card";
import { Award01, BookOpen01, Users01, UsersCheck } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { shareOf } from "@/lib/analytics-display";
import { programOverview } from "@/lib/mock/analytics";

/** Program Overview — Figma 12489:92497. */
export function OverviewTab() {
  const data = programOverview();

  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Total Enrollments"
          value={data.totalEnrollments.toLocaleString("en-US")}
          icon={Users01}
          tone="blue"
          caption={`${data.liveLearners} Live. ${data.selfPacedLearners} Self Paced`}
        />
        <StatCard
          label="Active Learners"
          value={data.activeLearners.toLocaleString("en-US")}
          icon={UsersCheck}
          tone="green"
          caption={`${shareOf(data.activeLearners, data.totalEnrollments)}% of all learners`}
        />
        <StatCard
          label="Average grade"
          value={`${data.averageGrade}%`}
          icon={BookOpen01}
          tone="blue"
          caption="Across all pathways"
        />
        <StatCard
          label="Completion Rate"
          value={`${shareOf(data.completedLearners, data.totalEnrollments)}%`}
          icon={Award01}
          tone="teal"
          caption={`${data.completedLearners} of ${data.totalEnrollments} completed`}
        />
      </div>

      {/* 727 + 360 over a 1111 column with a 16px gutter, as the comp lays it
          out — fr units rather than fixed widths so the pair still fills the
          column exactly, the `grid-cols-[735fr_360fr]` device the dashboard
          already uses. */}
      <div className="grid grid-cols-[727fr_360fr] items-start gap-4">
        <div className="flex flex-col gap-4">
          <EngagementCard data={data.engagement} />
          <PathwayPerformanceCard rows={data.pathwayPerformance} />
        </div>
        <div className="flex flex-col gap-4">
          <GradeDistributionCard buckets={data.gradeBuckets} />
          <AtRiskCard learners={data.atRisk} />
        </div>
      </div>
    </>
  );
}
