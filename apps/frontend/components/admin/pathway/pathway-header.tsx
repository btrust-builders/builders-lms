import { Edit02, Trash01 } from "@/components/icons";
import { PathwayCover } from "@/components/admin/pathway-cover";
import { PathwayLevelTag } from "@/components/admin/pathway-level";
import { PublishMenu } from "@/components/admin/pathway/pathway-menus";
import { PublishToggle } from "@/components/admin/pathway/publish-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { Pathway, PathwayStats } from "@/lib/types/pathways";
import { ENGAGEMENT_MODE_LABELS } from "@/lib/validation/pathway-options";

/**
 * The block above the tabs on the pathway detail page — cover, title, mode
 * pills, publish switch, and the four figures for the pathway as a whole
 * (Figma 12489:80605).
 */
export function PathwayHeader({ pathway, stats }: { pathway: Pathway; stats: PathwayStats }) {
  const figures = [
    { label: "Total Learners", value: stats.totalLearners.toLocaleString("en-US") },
    { label: "Completion Rate", value: `${stats.completionRate}%` },
    { label: "Live Cohort Learners", value: stats.liveCohortLearners.toLocaleString("en-US") },
    { label: "Self-paced Learners", value: stats.selfPacedLearners.toLocaleString("en-US") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-display-sm text-gray-900">{pathway.title}</h1>
            <PathwayLevelTag level={pathway.level} />
          </div>
          <div className="flex items-center gap-2">
            {pathway.modes.map((mode) => (
              <Badge key={mode} tone="blue">
                {ENGAGEMENT_MODE_LABELS[mode]}
              </Badge>
            ))}
            <p className="text-sm text-gray-500">
              {stats.totalLearners.toLocaleString("en-US")} learners • {pathway.weeks} weeks
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <PublishToggle published={pathway.status === "Published"} />
          {/* A sibling, not the toggle itself: a control cannot be both a
              switch and a menu button — the roles are mutually exclusive. */}
          <PublishMenu pathwayId={pathway.id} />
          <Button variant="secondary" size="icon" disabled aria-label="Edit pathway">
            <Edit02 className="size-5" />
          </Button>
          <Button variant="secondary" size="sm" disabled className="text-red-700">
            <Trash01 />
            Archive
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,320px)_1fr] items-stretch gap-4">
        {/* Stretches to the height of the 2x2 figures beside it, as drawn. */}
        <PathwayCover
          title={pathway.title}
          coverUrl={pathway.coverUrl}
          sizes="320px"
          className="h-full w-full text-4xl"
        />
        <div className="grid grid-cols-2 gap-4">
          {figures.map((figure) => (
            <Card key={figure.label} className="flex flex-col gap-1 border-gray-100 p-4">
              <p className="text-sm text-gray-900">{figure.label}</p>
              <p className="font-display text-display-sm text-gray-900">{figure.value}</p>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
