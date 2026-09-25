import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { CurriculumTab } from "@/components/admin/pathway/curriculum-tab";
import { LearnersTab } from "@/components/admin/pathway/learners-tab";
import { OverviewTab } from "@/components/admin/pathway/overview-tab";
import { PathwayHeader } from "@/components/admin/pathway/pathway-header";
import { AlertTriangle } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { AlertCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { getPathwayDetail } from "@/lib/mock/pathways";
import { asPage, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";
import {
  ENGAGEMENT_MODE_LABELS,
  PATHWAY_TABS,
  PATHWAY_TAB_LABELS,
  asEngagementMode,
  asPathwayTab,
  type EngagementMode,
  type PathwayTab,
} from "@/lib/validation/pathway-options";

export const metadata = { title: "Pathway" };

/**
 * Pathway detail — Figma 12489:80605 and siblings.
 *
 * Two selections, both in the URL so each view is linkable and the page stays a
 * server component: `?mode=` picks Live Cohort or Self-paced, `?tab=` picks
 * Overview / Curriculum / Learners. Unknown values fall back rather than
 * rendering nothing.
 *
 * Only "Mastering Bitcoin" has populated fixtures; every other pathway returns
 * the empty shape, which is how the design's "New …" frames are reachable.
 */
export default async function PathwayDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  await requireAdmin();

  const { id } = await params;
  const detail = getPathwayDetail(id);
  if (!detail) notFound();
  const { pathway, stats } = detail;

  const query = await searchParams;
  // Narrowed twice, because there are two questions and the shared helper can
  // only answer the first. `asEngagementMode` checks the value is a real mode;
  // only the record can say whether THIS pathway offers it. A pathway created
  // self-paced-only would otherwise fall back to live-cohort and render
  // Breakout Groups, Faculty and Live Sessions with no tab selected.
  const requested = asEngagementMode(one(query, "mode"));
  const mode = pathway.modes.includes(requested) ? requested : pathway.modes[0];
  const tab = asPathwayTab(one(query, "tab"));

  const modeDetail = detail.modes[mode];

  // Narrowed against this record's page count, not only against "is a number":
  // ?page=999 used to render an empty table. Lesson 43's second question.
  const page = asPage(one(query, "page"), modeDetail.learnerPages);

  /**
   * Every link carries both selections, so changing one keeps the other. `page`
   * is deliberately not carried across a mode or tab change: that lands on a
   * different list, where the old page number means nothing.
   *
   * Built by hand rather than with URLSearchParams because there is nothing to
   * escape — both values are narrowed to their slug unions above, and
   * `pathway.id` is the fixture's own id, not the raw route param.
   */
  const href = (next: { mode?: EngagementMode; tab?: PathwayTab; page?: number }) => {
    const paged = next.page && next.page > 1 ? `&page=${next.page}` : "";
    return `/admin/pathways/${pathway.id}?mode=${next.mode ?? mode}&tab=${next.tab ?? tab}${paged}`;
  };

  return (
    <AdminShell
      pathname="/admin/pathways"
      back={{ href: "/admin/pathways", label: "Back to pathways" }}
    >
      <PathwayHeader pathway={pathway} stats={stats} />

      <Tabs
        variant="segmented"
        aria-label="Engagement mode"
        active={mode}
        items={pathway.modes.map((m) => ({
          key: m,
          label: ENGAGEMENT_MODE_LABELS[m],
          href: href({ mode: m }),
          badge: (
            <Badge>
              {m === "live-cohort" ? stats.liveCohortLearners : stats.selfPacedLearners}
            </Badge>
          ),
        }))}
      />

      <div className="grid grid-cols-3 gap-4">
        <AlertCard
          label="Dropout Risk"
          value={String(modeDetail.stats.dropoutRisk)}
          caption="learners at risk"
          icon={AlertTriangle}
          tone="red"
        />
        <AlertCard
          label="Avg Completion Time"
          value={String(modeDetail.stats.avgCompletionDays)}
          caption="days (median)"
          icon={AlertTriangle}
          tone="yellow"
        />
        <AlertCard
          label="Total Learners Graduated"
          value={String(modeDetail.stats.graduated)}
          caption="this quarter"
          icon={AlertTriangle}
          tone="blue"
        />
      </div>

      <Tabs
        aria-label="Pathway sections"
        active={tab}
        items={PATHWAY_TABS.map((t) => ({
          key: t,
          label: PATHWAY_TAB_LABELS[t],
          href: href({ tab: t }),
        }))}
      />

      {tab === "overview" ? (
        <OverviewTab overview={modeDetail.overview} mode={mode} pathwayId={pathway.id} />
      ) : tab === "curriculum" ? (
        <CurriculumTab weeks={modeDetail.curriculum} pathwayId={pathway.id} />
      ) : (
        <LearnersTab
          learners={modeDetail.learners}
          pathwayId={pathway.id}
          total={modeDetail.learnerTotal}
          totalPages={modeDetail.learnerPages}
          page={page}
          hrefFor={(p) => href({ page: p })}
        />
      )}
    </AdminShell>
  );
}
