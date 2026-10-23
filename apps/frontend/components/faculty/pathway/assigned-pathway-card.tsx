import { PathwayCover } from "@/components/admin/pathway-cover";
import { PathwayLevelTag } from "@/components/admin/pathway-level";
import { ArrowRight, Discord, Edit03 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { MyPathway } from "@/lib/types/pathways";
import { PATHWAY_STATUS_TONES } from "@/lib/validation/pathway-options";
import { ModeBadges } from "@/components/faculty/pathway/mode-badges";

/**
 * One tile in the faculty Pathways grid — Figma "Pathway Card" as instanced on
 * 13728:148552: cover, level, mode pills, title, description and duration over
 * the pathway's completion bar.
 *
 * The completion rate is pathway-wide (every enrolment, not just this faculty
 * member's cohorts) — the comp's "Average completion rate". Open pathway is the
 * one live action; Edit content and the Discord button are drawn disabled:
 * editing is an admin act, and no pathway channel URL is stored to open.
 *
 * The status badge is drawn only off Published: a cohort can run on a Draft
 * pathway, and the comp's cards (all published) carry no status.
 */
export function AssignedPathwayCard({ item }: { item: MyPathway }) {
  const { pathway, completionRate } = item;
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex gap-4">
        <PathwayCover
          title={pathway.title}
          coverUrl={pathway.coverUrl}
          sizes="144px"
          className="h-auto w-36 self-stretch rounded"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <PathwayLevelTag level={pathway.level} />
            <div className="flex items-center gap-1">
              {pathway.status !== "Published" ? (
                <Badge tone={PATHWAY_STATUS_TONES[pathway.status]}>{pathway.status}</Badge>
              ) : null}
              <ModeBadges modes={pathway.modes} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-base font-semibold text-gray-900">{pathway.title}</h3>
            {/* Fixed two lines, so cards beside each other keep one height. */}
            <p className="line-clamp-2 h-10 text-sm text-gray-500">{pathway.description}</p>
          </div>
          <p className="flex items-center gap-1 text-xs font-medium">
            <span className="text-gray-400">Duration:</span>
            <span className="text-gray-500">{pathway.weeks} Weeks</span>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-600">Average completion rate</span>
          <span className="font-medium text-gray-500">{completionRate}%</span>
        </div>
        <ProgressBar value={completionRate} label={`${pathway.title} completion rate`} />
      </div>

      <div className="flex items-center gap-2">
        <ButtonLink
          href={`/dashboard/pathways/${encodeURIComponent(pathway.slug)}`}
          variant="secondary"
          size="sm"
        >
          Open pathway
          <ArrowRight className="size-5" />
        </ButtonLink>
        <Button variant="secondary" size="sm" disabled>
          <Edit03 className="size-5" />
          Edit content
        </Button>
        <Button variant="secondary" size="icon" disabled aria-label={`${pathway.title} channel`}>
          <Discord className="size-5" />
        </Button>
      </div>
    </article>
  );
}
