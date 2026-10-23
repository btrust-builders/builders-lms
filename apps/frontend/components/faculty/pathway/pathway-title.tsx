import { PathwayLevelTag } from "@/components/admin/pathway-level";
import { Eye } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Pathway } from "@/lib/types/pathways";
import { PATHWAY_STATUS_TONES } from "@/lib/validation/pathway-options";
import { ModeBadges } from "@/components/faculty/pathway/mode-badges";

/**
 * The faculty pathway page's title block — Figma 13728:167586: title and
 * level, the mode pills, "N learners • W weeks", and the status beside a
 * Preview drawn disabled (no learner view to preview into yet).
 *
 * `learners` is the pathway-wide count, as the admin header prints it.
 */
export function PathwayTitle({ pathway, learners }: { pathway: Pathway; learners: number }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-3">
          <h1 className="truncate font-display text-display-xs font-semibold text-gray-900">
            {pathway.title}
          </h1>
          <PathwayLevelTag level={pathway.level} />
        </div>
        <div className="flex items-center gap-2">
          <ModeBadges modes={pathway.modes} />
          <p className="text-sm text-gray-900">
            {learners.toLocaleString("en-US")} learners • {pathway.weeks} weeks
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Badge tone={PATHWAY_STATUS_TONES[pathway.status]}>{pathway.status}</Badge>
        <Button variant="secondary" size="sm" disabled>
          <Eye className="size-5" />
          Preview
        </Button>
      </div>
    </div>
  );
}
