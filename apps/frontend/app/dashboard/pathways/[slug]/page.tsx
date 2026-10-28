import { notFound } from "next/navigation";
import { CurriculumTab } from "@/components/admin/pathway/curriculum-tab";
import { CohortFilterForm } from "@/components/faculty/cohort/cohort-filter-form";
import { FacultyLearnersCard } from "@/components/faculty/cohort/faculty-learners-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { PathwayOverviewTab } from "@/components/faculty/pathway/pathway-overview";
import { PathwayTitle } from "@/components/faculty/pathway/pathway-title";
import { AlertTriangle, Users01 } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs } from "@/components/ui/tabs";
import { getCurriculum } from "@/lib/api/curriculum";
import { getMyPathway, listMyStudentsOrAll } from "@/lib/api/faculty";
import { getOverview } from "@/lib/api/overview";
import { modeStatsOf } from "@/lib/api/pathways";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import {
  ENGAGEMENT_MODE_LABELS,
  FACULTY_PATHWAY_TABS,
  FACULTY_PATHWAY_TAB_LABELS,
  asEngagementMode,
  asFacultyPathwayTab,
  type EngagementMode,
  type FacultyPathwayTab,
} from "@/lib/validation/pathway-options";

export const metadata = { title: "Pathway" };

const BACK = { href: "/dashboard/pathways", label: "Back to pathways" };

/** A tab that failed to load, in place of that tab and nothing else. */
function TabError({ what }: { what: string }) {
  return (
    <Card className="p-6">
      <EmptyState icon={AlertTriangle} message={`Could not load ${what}. Refresh to try again.`} />
    </Card>
  );
}

/**
 * One of the caller's pathways — Figma 13728:167575 / 169018 / 168477 (Live
 * Cohort) and 168034 / 172801 / 168752 (Self-paced), from
 * `/faculty/pathways/{slug}`. A pathway none of their cohorts runs is the
 * API's 404 and `notFound()` here, like a missing slug.
 *
 * Read-only. `?mode=` and `?tab=` as on the admin page, and only the active
 * tab's data is fetched:
 * - Overview: the mode's figures (pathway-wide counts), objectives, the
 *   caller's cohorts' teaching team, links, eligibility and pacing.
 * - Curriculum: the admin outline, `readOnly` — the same in both modes, as the
 *   curriculum belongs to the pathway, not a mode.
 * - Roster: the caller's own cohorts' learners on this pathway (My Students,
 *   narrowed by `?pathway=`), with `?cohort=`. Self-paced learners belong to
 *   no cohort and so to no faculty member: an empty state says so.
 */
export default async function FacultyPathwayPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const tab = asFacultyPathwayTab(one(query, "tab"));
  const requested = asEngagementMode(one(query, "mode"));
  const page = asPageNumber(one(query, "page"));
  const requestedCohort = one(query, "cohort") || undefined;

  // The roster only exists in Live Cohort (self-paced learners are in no
  // cohort), so it is fetched only for a live request; a self-paced request
  // that falls back to live — the pathway does not offer it — fetches below.
  const [, detail, overview, curriculum, liveRoster] = await Promise.all([
    requireFaculty(),
    getMyPathway(slug).catch(() => undefined),
    tab === "overview" ? getOverview(slug, requested, "faculty").catch(() => null) : null,
    tab === "curriculum" ? getCurriculum(slug, "faculty").catch(() => null) : null,
    tab === "roster" && requested === "live-cohort"
      ? listMyStudentsOrAll(requestedCohort, page, { pathway: slug })
      : null,
  ]);

  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <FacultyShell pathname="/dashboard/pathways" back={BACK}>
        <TabError what="this pathway" />
      </FacultyShell>
    );
  }

  const { pathway } = detail;
  const mode = pathway.modes.includes(requested) ? requested : pathway.modes[0];
  const roster =
    tab === "roster" && mode === "live-cohort"
      ? (liveRoster ?? (await listMyStudentsOrAll(requestedCohort, page, { pathway: slug })))
      : null;

  const href = (next: {
    mode?: EngagementMode;
    tab?: FacultyPathwayTab;
    page?: number;
    cohort?: string;
  }) => {
    const qs = new URLSearchParams({ mode: next.mode ?? mode, tab: next.tab ?? tab });
    if (next.cohort) qs.set("cohort", next.cohort);
    if (next.page && next.page > 1) qs.set("page", String(next.page));
    return `/dashboard/pathways/${encodeURIComponent(pathway.slug)}?${qs}`;
  };

  return (
    <FacultyShell pathname="/dashboard/pathways" back={BACK}>
      <PathwayTitle pathway={pathway} learners={detail.totalLearners} />

      <Tabs
        variant="segmented"
        aria-label="Engagement mode"
        active={mode}
        items={pathway.modes.map((m) => ({
          key: m,
          label: ENGAGEMENT_MODE_LABELS[m],
          href: href({ mode: m }),
        }))}
      />

      <Tabs
        aria-label="Pathway sections"
        active={tab}
        items={FACULTY_PATHWAY_TABS.map((t) => ({
          key: t,
          label: FACULTY_PATHWAY_TAB_LABELS[t],
          href: href({ tab: t }),
        }))}
      />

      {tab === "overview" ? (
        overview === null ? (
          <TabError what="the overview" />
        ) : (
          <PathwayOverviewTab
            pathway={pathway}
            mode={mode}
            stats={modeStatsOf(detail, mode)}
            overview={overview}
            faculty={detail.faculty}
          />
        )
      ) : tab === "curriculum" ? (
        curriculum === null ? (
          <TabError what="the curriculum" />
        ) : (
          <CurriculumTab weeks={curriculum} pathwayId={pathway.slug} readOnly />
        )
      ) : mode === "self-paced" ? (
        <Card className="p-6">
          <EmptyState
            icon={Users01}
            message="Self-paced learners are not in a cohort, so none are assigned to you."
          />
        </Card>
      ) : !roster?.roster ? (
        <TabError what="the roster" />
      ) : (
        <FacultyLearnersCard
          title="Pathway Learners"
          assignLabel="Invite users"
          searchId="faculty-pathway-learner-search"
          roster={roster.roster}
          hrefFor={(p) => href({ page: p, cohort: roster.cohort })}
          emptyMessage={
            roster.cohort ? "No learners in this cohort yet" : "No learners in your cohorts yet"
          }
          filter={
            <CohortFilterForm
              action={`/dashboard/pathways/${encodeURIComponent(pathway.slug)}`}
              cohorts={detail.cohorts}
              value={roster.cohort}
              hidden={{ mode, tab: "roster" }}
            />
          }
        />
      )}
    </FacultyShell>
  );
}
