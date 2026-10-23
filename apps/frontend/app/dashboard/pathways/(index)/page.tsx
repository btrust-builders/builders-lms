import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { AssignedPathwayCard } from "@/components/faculty/pathway/assigned-pathway-card";
import { CurriculumStatusCard } from "@/components/faculty/pathway/curriculum-status-card";
import {
  AlertTriangle,
  BookOpen01,
  ClipboardCheck,
  ClockStopwatch,
  Inbox01,
  RefreshCw01,
} from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { plural, shareOf } from "@/lib/analytics-display";
import { getCurriculum } from "@/lib/api/curriculum";
import { listMyPathways } from "@/lib/api/faculty";
import { one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import type { MyPathway } from "@/lib/types/pathways";

export const metadata = { title: "Pathways" };

const TITLE = "Pathways";
const DESCRIPTION = "Curriculums you are assigned to across live cohorts and self-paced tracks";

/**
 * The faculty Pathways index — Figma 13728:148493, from `GET /faculty/pathways`:
 * the pathways the caller's cohorts run (Active assignments only).
 *
 * The four tiles are summed from that list, so they cannot disagree with the
 * grid. The completion figures are pathway-wide counts (every enrolment), not
 * the caller's cohorts' — the cards say "Average completion rate", as drawn.
 * Read-only: the comp's authoring controls are drawn disabled. Search has no
 * endpoint and the comp's Filter has nothing to filter, so both are disabled.
 *
 * `?pathway=` picks the Curriculum Status table's pathway, defaulting to the
 * first; an unknown slug falls back to it rather than 404ing the index.
 */
export default async function FacultyPathwaysPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const [, pathways] = await Promise.all([requireFaculty(), listMyPathways().catch(() => null)]);

  if (pathways === null) {
    return (
      <FacultyShell pathname="/dashboard/pathways" title={TITLE} description={DESCRIPTION}>
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load your pathways. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }

  const requested = one(query, "pathway");
  const selected =
    pathways.find((p) => p.pathway.slug === requested)?.pathway.slug ?? pathways[0]?.pathway.slug;
  const weeks = selected ? await getCurriculum(selected, "faculty").catch(() => null) : null;

  const sum = (pick: (p: MyPathway) => number) => pathways.reduce((total, p) => total + pick(p), 0);
  const cohorts = sum((p) => p.cohorts.length);
  const weeksTotal = sum((p) => p.weeksTotal);
  const learners = sum((p) => p.learners);
  const completion = shareOf(
    sum((p) => p.completed),
    learners,
  );

  return (
    <FacultyShell pathname="/dashboard/pathways" title={TITLE} description={DESCRIPTION}>
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Assigned Pathways"
          value={String(pathways.length)}
          caption={`across ${plural(cohorts, "cohort")}`}
          icon={Inbox01}
          tone="blue"
        />
        <StatCard
          label="Weeks Published"
          value={String(sum((p) => p.weeksPublished))}
          caption={`of ${plural(weeksTotal, "week")} in total`}
          icon={ClipboardCheck}
          tone="blue"
        />
        <StatCard
          label="Materials"
          value={String(sum((p) => p.lectures))}
          caption="lectures across your pathways"
          icon={RefreshCw01}
          tone="blue"
        />
        <StatCard
          label="Avg. Completion"
          value={`${completion}%`}
          caption={`of ${plural(learners, "learner")} on your pathways`}
          icon={ClockStopwatch}
          tone="blue"
        />
      </div>

      <Card className="flex flex-col gap-4 p-6">
        <CardHeader title="Assigned Pathways" />
        <SearchFilterRow id="faculty-pathway-search" label="Search pathways" />
        {pathways.length === 0 ? (
          <EmptyState icon={BookOpen01} message="None of your cohorts runs a pathway yet." />
        ) : (
          <div className="grid grid-cols-2 items-start gap-4">
            {pathways.map((item) => (
              <AssignedPathwayCard key={item.pathway.slug} item={item} />
            ))}
          </div>
        )}
      </Card>

      {selected ? (
        <CurriculumStatusCard pathways={pathways} selected={selected} weeks={weeks} />
      ) : null}
    </FacultyShell>
  );
}
