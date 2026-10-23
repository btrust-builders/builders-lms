import { PathwayCover } from "@/components/admin/pathway-cover";
import {
  CardAction,
  EligibilityCard,
  ExternalLinksCard,
  ObjectivesCard,
  PacingCard,
} from "@/components/admin/pathway/overview-tab";
import { TeachingTeamCard } from "@/components/faculty/cohort/teaching-team-card";
import { Plus } from "@/components/icons";
import { FigureCard } from "@/components/ui/stat-card";
import type { FacultyPerson } from "@/lib/types/faculty";
import type { ModeStats, Pathway, PathwayOverview } from "@/lib/types/pathways";
import type { EngagementMode } from "@/lib/validation/pathway-options";

/**
 * The faculty pathway Overview — Figma 13728:167575 (Live Cohort) and
 * 13728:168034 (Self-paced), composed from the admin Overview's cards.
 *
 * The cover sits beside four figures for the selected mode: every enrolment in
 * that mode, pathway-wide — counts only, the caller's cohorts or not. The
 * comp's figure icons are left out: `FigureCard` is the admin pathway header's
 * tile, and one pathway, two tile styles would drift.
 *
 * Live Cohort: Objectives, then the caller's cohorts' Teaching Team beside the
 * mode's links. Self-paced: Objectives beside Eligibility, then the Pacing
 * guide beside the links — no Teaching Team, as drawn (no cohort teaches it).
 * Every edit and add is drawn disabled: editing a pathway is an admin act.
 */
export function PathwayOverviewTab({
  pathway,
  mode,
  stats,
  overview,
  faculty,
}: {
  pathway: Pathway;
  mode: EngagementMode;
  stats: ModeStats;
  overview: PathwayOverview;
  faculty: FacultyPerson[];
}) {
  const links = (
    <ExternalLinksCard
      title="Linked Channels"
      links={overview.externalLinks}
      action={<CardAction icon={Plus} label="Add" />}
    />
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[minmax(0,440px)_1fr] gap-4">
        {/* Out of flow, so the figures — not the artwork's own aspect — set
            the row's height, and the cover fills it, as drawn. */}
        <div className="relative">
          <PathwayCover
            title={pathway.title}
            coverUrl={pathway.coverUrl}
            sizes="440px"
            className="absolute inset-0 size-full text-4xl"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <FigureCard
            label="Total Learners"
            value={stats.learners.toLocaleString("en-US")}
            caption="all time"
          />
          <FigureCard
            label="Total Learners Graduated"
            value={stats.completed.toLocaleString("en-US")}
            caption="all time"
          />
          {/* An em dash, not 0: nobody having completed is not "finished on day one". */}
          <FigureCard
            label="Avg Completion Time"
            value={stats.avgCompletionDays === null ? "—" : String(stats.avgCompletionDays)}
            caption="days (median)"
          />
          <FigureCard
            label="Completion rate"
            value={`${stats.completionRate}%`}
            caption="all time"
          />
        </div>
      </div>

      {mode === "live-cohort" ? (
        <>
          <ObjectivesCard objectives={overview.objectives} />
          <div className="grid grid-cols-2 items-start gap-4">
            <TeachingTeamCard faculty={faculty} columns={1} />
            {links}
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 items-start gap-4">
            <ObjectivesCard objectives={overview.objectives} />
            <EligibilityCard requirements={overview.eligibility} />
          </div>
          <div className="grid grid-cols-2 items-start gap-4">
            <PacingCard entries={overview.sessions} />
            {links}
          </div>
        </>
      )}
    </div>
  );
}
