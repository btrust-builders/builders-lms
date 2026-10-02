import { AdminShell } from "@/components/admin/admin-shell";
import { LatestNoticesCard } from "@/components/admin/dashboard/latest-notices";
import { PathwayDistributionCard } from "@/components/admin/dashboard/pathway-distribution";
import { PendingActionsCard } from "@/components/admin/dashboard/pending-actions";
import { QuickLinksCard } from "@/components/admin/dashboard/quick-links";
import { AlertTriangle, Award01, BookOpen01, Users01, UsersCheck } from "@/components/icons";
import { AlertCard, StatCard } from "@/components/ui/stat-card";
import { plural, shareOf } from "@/lib/analytics-display";
import { listCohorts } from "@/lib/api/cohorts";
import { getDashboard } from "@/lib/api/dashboard";
import { listNotices } from "@/lib/api/notices";
import { listPathways } from "@/lib/api/pathways";
import { countPathways } from "@/lib/types/pathways";
import { firstName } from "@/lib/admin-display";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Dashboard" };

/**
 * Admin dashboard — Figma "Admin Dashboard > Dashboard" (12489:71503).
 *
 * Every figure is real: the KPI tiles and the distribution from
 * `GET /dashboard`, Active Cohorts and Quick Links from `GET /cohorts`, Total
 * Pathways from `GET /pathways`, Latest Notices from `GET /notices`. Change
 * chips appear only where a change is counted (new learners in 30 days,
 * pathways created this year) — no past rate is recorded to compare
 * completion against. Pending Actions has no source and says so.
 */
export default async function AdminDashboardPage() {
  // Concurrent for the same reason /admin/pathways is: the two calls are
  // independent, and `listPathways` carries its own `.catch` so a non-admin's
  // rejected fetch cannot race the redirect out of `requireAdmin`.
  const [user, pathways, cohortList, noticeList, dash] = await Promise.all([
    requireAdmin(),
    listPathways().catch(() => null),
    listCohorts().catch(() => null),
    listNotices().catch(() => null),
    getDashboard().catch(() => null),
  ]);
  const cohorts = cohortList?.counts ?? null;
  // "—" on a failed fetch, never 0 — the Total Pathways tile's rule below.
  const figure = (value: number | null | undefined) =>
    value === null || value === undefined ? "—" : value.toLocaleString("en-US");

  return (
    <AdminShell pathname="/admin" title={`Welcome back, ${firstName(user.name)} 👋🏽`}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-4 gap-4">
          <StatCard
            label="Total Learners"
            value={figure(dash?.totalLearners)}
            change={dash?.newLearners ? { value: `+${dash.newLearners}`, direction: "up" } : undefined}
            caption={dash ? `+${dash.newLearners} enrolled in the last 30 days` : "—"}
            icon={Users01}
            tone="blue"
          />
          <StatCard
            label="Active Cohorts"
            value={cohorts ? String(cohorts.live) : "—"}
            caption={cohorts ? `Across ${plural(cohorts.pathways, "pathway")}` : "—"}
            icon={UsersCheck}
            tone="green"
          />
          {/*
            An em dash rather than 0 when the fetch failed, matching the
            omitted badge on /admin/pathways: "0 pathways" is a claim about the
            catalogue, and a failed fetch is not one.
          */}
          <StatCard
            label="Total Pathways"
            value={pathways ? String(countPathways(pathways).pathways) : "—"}
            change={
              dash?.pathwaysCreatedThisYear
                ? { value: `+${dash.pathwaysCreatedThisYear}`, direction: "up" }
                : undefined
            }
            caption={dash ? `+${dash.pathwaysCreatedThisYear} new pathways added this year` : "—"}
            icon={BookOpen01}
            tone="blue"
          />
          <StatCard
            // No change chip: no past rate is recorded to compare against, and
            // the comp's "Below 90% target" had no target behind it.
            label="Completion Rates"
            value={dash ? `${shareOf(dash.completedEnrolments, dash.totalEnrolments)}%` : "—"}
            caption={
              dash ? `${dash.completedEnrolments} of ${dash.totalEnrolments} enrolments completed` : "—"
            }
            icon={Award01}
            tone="teal"
          />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <AlertCard
            label="Dropout Risk"
            value={figure(dash?.dropoutRisk)}
            caption="learners at risk or behind"
            icon={AlertTriangle}
            tone="red"
          />
          <AlertCard
            label="Avg Completion Time"
            value={figure(dash?.medianCompletionDays)}
            caption="days (median)"
            icon={AlertTriangle}
            tone="yellow"
          />
          <AlertCard
            label="Total Learners Graduated"
            value={figure(dash?.graduatedThisQuarter)}
            caption="this quarter"
            icon={AlertTriangle}
            tone="blue"
          />
        </div>
      </div>

      {/* 735 / 360 in the design, i.e. roughly 2fr / 1fr with the 16px gutter. */}
      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex flex-col gap-4">
          <PathwayDistributionCard
            items={
              dash?.pathwayDistribution.map((p) => ({
                slug: p.slug,
                title: p.title,
                learners: p.learners,
                percent: shareOf(p.learners, dash.totalEnrolments),
              })) ?? null
            }
          />
          <PendingActionsCard />
        </div>
        <div className="flex flex-col gap-4">
          <LatestNoticesCard notices={noticeList?.notices ?? null} />
          <QuickLinksCard cohorts={cohorts} />
        </div>
      </div>
    </AdminShell>
  );
}
