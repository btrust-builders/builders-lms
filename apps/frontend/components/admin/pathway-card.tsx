import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Edit02, Trash01 } from "@/components/icons";
import { PathwayCover } from "@/components/admin/pathway-cover";
import { PathwayLevelTag } from "@/components/admin/pathway-level";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { Pathway } from "@/lib/types/pathways";
import type { PathwayStatus } from "@/lib/validation/pathway-options";

const STATUS_TONE: Record<PathwayStatus, BadgeTone> = {
  Published: "green",
  Draft: "yellow",
  Archived: "gray",
};

/**
 * One tile in the Academy Pathways grid — Figma "Pathway Card" (12489:72341),
 * 524x182 in a two-up grid.
 *
 * Edit and archive are drawn but inert: neither the Create/Edit wizard nor an
 * archive endpoint exists in this slice.
 */
export function PathwayCard({ pathway }: { pathway: Pathway }) {
  const { id, title, description, level, status, weeks, coverUrl } = pathway;
  return (
    <article className="flex gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <PathwayCover
        title={title}
        coverUrl={coverUrl}
        sizes="144px"
        className="h-full w-36 self-stretch"
      />

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <PathwayLevelTag level={level} />
            <Badge tone={STATUS_TONE[status]}>{status}</Badge>
          </div>
          {/* Fixed 72px, as Figma draws it, so a two-line description does not
              make its card taller than the one beside it. */}
          <div className="flex h-18 flex-col gap-2">
            <h3 className="text-base font-semibold text-gray-900">{title}</h3>
            <p className="line-clamp-2 text-sm text-gray-500">{description}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <hr className="border-gray-200" />
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1 text-xs font-medium">
              <span className="text-gray-400">Duration:</span>
              <span className="text-gray-500">{weeks} Weeks</span>
            </p>
            <div className="flex items-center gap-3.5">
              <Link
                href={`/admin/pathways/${id}`}
                className="text-sm font-medium text-secondary-500 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
              >
                View
              </Link>
              <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${title}`}>
                <Edit02 className="size-5" />
              </Button>
              <Button variant="ghost" size="icon-sm" disabled aria-label={`Archive ${title}`}>
                <Trash01 />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
