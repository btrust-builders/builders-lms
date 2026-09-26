import { AdminShell } from "@/components/admin/admin-shell";
import { LatestNoticesCard } from "@/components/admin/dashboard/latest-notices";
import { PathwayDistributionCard } from "@/components/admin/dashboard/pathway-distribution";
import { PendingActionsCard } from "@/components/admin/dashboard/pending-actions";
import { QuickLinksCard } from "@/components/admin/dashboard/quick-links";
import { AlertTriangle, Award01, BookOpen01, Users01, UsersCheck } from "@/components/icons";
import { AlertCard, StatCard } from "@/components/ui/stat-card";
import {
  pathwayDistribution,
  pendingActions,
  pendingActionsCount,
} from "@/lib/mock/admin";
import { cohortCounts } from "@/lib/mock/cohorts";
import { latestNotices } from "@/lib/mock/notices";
import { pathwayCounts } from "@/lib/mock/pathways";
import { firstName } from "@/lib/admin-display";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Dashboard" };

/**
 * Admin dashboard — Figma "Admin Dashboard > Dashboard" (12489:71503).
 *
 * Everything below the greeting is mock data; see lib/mock/admin.ts for why and
 * for what replaces it. The signed-in user is real.
 */
export default async function AdminDashboardPage() {
  const user = await requireAdmin();

  return (
    <AdminShell pathname="/admin" title={`Welcome back, ${firstName(user.name)} 👋🏽`}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          <StatCard
            label="Total Learners"
            value="1,700"
            change={{ value: "+326", direction: "up" }}
            caption="+326 enrolled in the last 30 days"
            icon={Users01}
            tone="blue"
          />
          <StatCard
            label="Active Cohorts"
            value={String(cohortCounts().live)}
            caption={`Across ${cohortCounts().pathways} pathways`}
            icon={UsersCheck}
            tone="green"
          />
          <StatCard
            label="Total Pathways"
            value={String(pathwayCounts().pathways)}
            change={{ value: "+2", direction: "up" }}
            caption="+2 new pathways added this year"
            icon={BookOpen01}
            tone="blue"
          />
          <StatCard
            label="Completion Rates"
            value="83%"
            change={{ value: "-4 pts", direction: "down" }}
            caption="Below 90% target this month"
            icon={Award01}
            tone="teal"
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <AlertCard
            label="Dropout Risk"
            value="214"
            caption="learners at risk"
            icon={AlertTriangle}
            tone="red"
          />
          <AlertCard
            label="Avg Completion Time"
            value="41"
            caption="days (median)"
            icon={AlertTriangle}
            tone="yellow"
          />
          <AlertCard
            label="Total Learners Graduated"
            value="1,345"
            caption="this quarter"
            icon={AlertTriangle}
            tone="blue"
          />
        </div>
      </div>

      {/* 735 / 360 in the design, i.e. roughly 2fr / 1fr with the 16px gutter. */}
      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex flex-col gap-4">
          <PathwayDistributionCard items={pathwayDistribution} />
          <PendingActionsCard items={pendingActions} count={pendingActionsCount} />
        </div>
        <div className="flex flex-col gap-4">
          <LatestNoticesCard notices={latestNotices} />
          <QuickLinksCard />
        </div>
      </div>
    </AdminShell>
  );
}
