import { AdminShell } from "@/components/admin/admin-shell";
import { AnalyticsTabs } from "@/components/admin/analytics/analytics-tabs";
import { LiveCohortTab } from "@/components/admin/analytics/live-cohort-tab";
import { OverviewTab } from "@/components/admin/analytics/overview-tab";
import { SelfPacedTab } from "@/components/admin/analytics/self-paced-tab";
import { AlertTriangle, Download01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getAnalyticsOverview, getModeAnalytics } from "@/lib/api/analytics";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";
import { asAnalyticsTab } from "@/lib/validation/analytics-options";

export const metadata = { title: "Program Analytics" };

/**
 * Program Analytics — Figma "Admin Dashboard > Analytics V2" (12489:92497,
 * 92687, 92890), from `GET /analytics/overview` and
 * `GET /analytics/learners?mode=`.
 *
 * All three frames carry the SAME name and are three states of one page, not
 * three pages: the segmented pill selects between them, so this is one route
 * with `?tab=`. Narrowed per lesson 43 — `asAnalyticsTab` clamps to `overview`
 * rather than 404ing, because an out-of-range param is a stale link. `?page=`
 * is shape-checked here and CLAMPED by the server, which echoes the page it
 * served.
 *
 * Each tab fetches only what it draws, concurrently and with its own
 * `.catch`: a failure is an inline error, never a confident page of zeros.
 * Entirely server-rendered apart from two dialogs and the row kebab.
 */
export default async function AdminAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const tab = asAnalyticsTab(one(query, "tab"));
  const page = asPageNumber(one(query, "page"));

  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  // The Self-paced tab also needs the Overview: its Grade Distribution is
  // programme-wide, as the comp draws it.
  const [, overview, mode] = await Promise.all([
    requireAdmin(),
    tab === "live" ? null : getAnalyticsOverview().catch(() => null),
    tab === "overview"
      ? null
      : getModeAnalytics(tab === "live" ? "live-cohort" : "self-paced", page).catch(() => null),
  ]);

  const failed = (
    <Card className="p-6">
      <EmptyState icon={AlertTriangle} message="Could not load analytics. Refresh to try again." />
    </Card>
  );

  return (
    <AdminShell
      pathname="/admin/analytics"
      title="Program Analytics"
      description="Live metrics across all users, pathways, and cohorts"
      action={
        // Drawn and disabled: there is no export menu, modal, format picker or
        // destination anywhere in the band. The comp gives it the
        // `announcement-02` megaphone, copy-pasted from the Post Notice button
        // it replaces; substituted with `Download01`.
        <Button size="sm" disabled className="gap-2">
          <Download01 className="size-5" />
          Export Reports
        </Button>
      }
    >
      <AnalyticsTabs active={tab} />

      {tab === "overview" ? overview ? <OverviewTab data={overview} /> : failed : null}
      {tab === "live" ? mode ? <LiveCohortTab data={mode} /> : failed : null}
      {tab === "self-paced" ? (
        mode ? (
          <SelfPacedTab data={mode} buckets={overview?.gradeBuckets ?? null} />
        ) : (
          failed
        )
      ) : null}
    </AdminShell>
  );
}
