import { AdminShell } from "@/components/admin/admin-shell";
import { AnalyticsTabs } from "@/components/admin/analytics/analytics-tabs";
import { LiveCohortTab } from "@/components/admin/analytics/live-cohort-tab";
import { OverviewTab } from "@/components/admin/analytics/overview-tab";
import { SelfPacedTab } from "@/components/admin/analytics/self-paced-tab";
import { Download01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";
import { asAnalyticsTab } from "@/lib/validation/analytics-options";

export const metadata = { title: "Program Analytics" };

/**
 * Program Analytics — Figma "Admin Dashboard > Analytics V2" (12489:92497,
 * 92687, 92890).
 *
 * All three frames carry the SAME name and are three states of one page, not
 * three pages: the segmented pill selects between them, so this is one route
 * with `?tab=`. Narrowed per lesson 43 — `asAnalyticsTab` clamps to `overview`
 * rather than 404ing, because an out-of-range param is a stale link. `?page=`
 * is clamped by the fixture that serves the page and returned on the payload,
 * so it is narrowed exactly once.
 *
 * Entirely server-rendered apart from two dialogs and the row kebab; no form,
 * no mutation and no zod anywhere in the band.
 */
export default async function AdminAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();

  const query = await searchParams;
  const tab = asAnalyticsTab(one(query, "tab"));
  const page = Number(one(query, "page")) || 1;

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

      {tab === "overview" ? <OverviewTab /> : null}
      {tab === "live" ? <LiveCohortTab page={page} /> : null}
      {tab === "self-paced" ? <SelfPacedTab page={page} /> : null}
    </AdminShell>
  );
}
