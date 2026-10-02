import { AtRiskCard } from "@/components/admin/analytics/at-risk-card";
import { EnrolmentsCard } from "@/components/admin/analytics/enrolments-card";
import { GradeDistributionCard } from "@/components/admin/analytics/grade-distribution-card";
import { PathwayPerformanceCard } from "@/components/admin/analytics/pathway-performance-card";
import { Award01, BookOpen01, Users01, UsersCheck } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { shareOf } from "@/lib/analytics-display";
import type { ProgramOverview } from "@/lib/types/analytics";

/** Program Overview — Figma 12489:92497, from `GET /analytics/overview`. */
export function OverviewTab({ data }: { data: ProgramOverview }) {
  return (
    <>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Total Enrollments"
          value={data.totalEnrolments.toLocaleString("en-US")}
          icon={Users01}
          tone="blue"
          caption={`${data.liveLearners} Live. ${data.selfPacedLearners} Self Paced`}
        />
        <StatCard
          label="Active Learners"
          value={data.activeLearners.toLocaleString("en-US")}
          icon={UsersCheck}
          tone="green"
          caption={`${shareOf(data.activeLearners, data.totalEnrolments)}% of all learners`}
        />
        <StatCard
          // Progress, labelled as the comp labels it: no grades are recorded.
          label="Average grade"
          value={`${data.averageProgress}%`}
          icon={BookOpen01}
          tone="blue"
          caption="Mean progress, all pathways"
        />
        <StatCard
          label="Completion Rate"
          value={`${shareOf(data.completedLearners, data.totalEnrolments)}%`}
          icon={Award01}
          tone="teal"
          caption={`${data.completedLearners} of ${data.totalEnrolments} completed`}
        />
      </div>

      {/* 727 + 360 over a 1111 column with a 16px gutter, as the comp lays it
          out — fr units rather than fixed widths so the pair still fills the
          column exactly, the `grid-cols-[735fr_360fr]` device the dashboard
          already uses. */}
      <div className="grid grid-cols-[727fr_360fr] items-start gap-4">
        <div className="flex flex-col gap-4">
          <EnrolmentsCard data={data.enrolmentsByMonth} />
          <PathwayPerformanceCard rows={data.pathwayProgress} />
        </div>
        <div className="flex flex-col gap-4">
          <GradeDistributionCard buckets={data.gradeBuckets} />
          <AtRiskCard learners={data.atRisk} total={data.atRiskTotal} />
        </div>
      </div>
    </>
  );
}
