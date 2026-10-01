import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { CurriculumTab } from "@/components/admin/pathway/curriculum-tab";
import { LearnersTab } from "@/components/admin/pathway/learners-tab";
import { OverviewTab } from "@/components/admin/pathway/overview-tab";
import { PathwayHeader } from "@/components/admin/pathway/pathway-header";
import { AlertTriangle } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { AlertCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { getCurriculum } from "@/lib/api/curriculum";
import { listPathwayLearners } from "@/lib/api/learners";
import { getOverview } from "@/lib/api/overview";
import { getPathway, modeStatsOf } from "@/lib/api/pathways";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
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
  const { id } = await params;
  const query = await searchParams;
  const tab = asPathwayTab(one(query, "tab"));
  // Shape only. "Is this a page number for THIS roster" cannot be answered
  // here any more — the clamp needs the total and the total needs the fetch —
  // so the server clamps and we render the page it settled on.
  const requestedPage = asPageNumber(one(query, "page"));

  // Concurrent, and only the active tab's data: `?tab=` comes off the URL, so
  // choosing costs no round trip, and Overview pays for one call rather than
  // three. Each has its own `.catch`, which is what makes `Promise.all` safe
  // here — without it a rejected fetch would race `requireAdmin`'s redirect
  // and reject with an ApiError instead of NEXT_REDIRECT.
  //
  // The Overview fetch sends the REQUESTED mode; the backend resolves it
  // against the pathway's own `modes` by the same rule as below, so it can
  // run concurrently with `getPathway` instead of waiting on it.
  const requested = asEngagementMode(one(query, "mode"));

  const [, detail, curriculum, roster, overview] = await Promise.all([
    requireAdmin(),
    getPathway(id).catch(() => undefined),
    tab === "curriculum" ? getCurriculum(id).catch(() => null) : null,
    tab === "learners" ? listPathwayLearners(id, requestedPage).catch(() => null) : null,
    tab === "overview" ? getOverview(id, requested).catch(() => null) : null,
  ]);

  // Three states, kept apart on purpose: a row, no such row, and could not
  // ask. `getPathway` turns ONLY a 404 into null, so a 500 or a timeout
  // arrives as undefined and cannot render a confident "this pathway does not
  // exist" over an outage.
  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <AdminShell pathname="/admin/pathways" title="Pathway">
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} message="Could not load this pathway. Refresh to try again." />
        </Card>
      </AdminShell>
    );
  }

  const pathway = detail.pathway;
  const stats = {
    totalLearners: detail.totalLearners,
    liveCohortLearners: detail.liveCohortLearners,
    selfPacedLearners: detail.selfPacedLearners,
    completionRate: detail.completionRate,
  };
  // The second half of the narrowing begun above: `asEngagementMode` checked
  // the value is a real mode, but only the record can say whether THIS
  // pathway offers it. A pathway created self-paced-only would otherwise fall
  // back to live-cohort and render Breakout Groups, Faculty and Live Sessions
  // with no tab selected.
  const mode = pathway.modes.includes(requested) ? requested : pathway.modes[0];

  // From the same response as the header figures: the tiles sit above the tab
  // strip and render on all three tabs, so they cannot hang off the Overview
  // payload.
  const modeStats = modeStatsOf(detail, mode);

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
    return `/admin/pathways/${pathway.slug}?mode=${next.mode ?? mode}&tab=${next.tab ?? tab}${paged}`;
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
          value={String(modeStats.dropoutRisk)}
          caption="learners at risk"
          icon={AlertTriangle}
          tone="red"
        />
        {/* An em dash, not 0: nobody having completed is not the same claim
            as everybody completing on their first day. */}
        <AlertCard
          label="Avg Completion Time"
          value={modeStats.avgCompletionDays === null ? "—" : String(modeStats.avgCompletionDays)}
          caption="days (median)"
          icon={AlertTriangle}
          tone="yellow"
        />
        <AlertCard
          label="Total Learners Graduated"
          value={String(modeStats.graduated)}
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

      {/* A failed tab fetch replaces that tab and nothing else — the header,
          the mode switch and the alert tiles all still render. The null
          branch lives here rather than inside the tab components so their
          props stay non-nullable: inside, `[]` and `null` would be two states
          one component had to tell apart, and "no curriculum yet" over a
          failed fetch is a claim about the pathway we do not have. */}
      {tab === "overview" ? (
        overview === null ? (
          <Card className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load the overview. Refresh to try again."
            />
          </Card>
        ) : (
          <OverviewTab overview={overview} mode={mode} pathwayId={pathway.slug} />
        )
      ) : tab === "curriculum" ? (
        curriculum === null ? (
          <Card className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load the curriculum. Refresh to try again."
            />
          </Card>
        ) : (
          <CurriculumTab weeks={curriculum} pathwayId={pathway.slug} />
        )
      ) : roster === null ? (
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load the learners. Refresh to try again."
          />
        </Card>
      ) : (
        <LearnersTab
          learners={roster.learners}
          pathwayId={pathway.slug}
          total={roster.total}
          totalPages={roster.totalPages}
          page={roster.page}
          hrefFor={(p) => href({ page: p })}
        />
      )}
    </AdminShell>
  );
}
