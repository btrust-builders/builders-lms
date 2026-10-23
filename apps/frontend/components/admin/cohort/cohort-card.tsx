import Link from "next/link";
import { CohortFacultyGroup } from "@/components/admin/cohort/cohort-faculty-group";
import { Calendar, Edit02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { dateRangeLabel } from "@/lib/cohort-display";
import type { Cohort } from "@/lib/types/cohorts";
import { COHORT_STATUS_LABELS, COHORT_STATUS_TONES } from "@/lib/validation/cohort-options";

/**
 * One tile in the Cohorts grid — Figma "Cohort Card / Base" (12489:72349),
 * 523.5x216 in a two-up grid.
 *
 * A server component: the only interactive things on it are three controls
 * nothing implements yet, so there is no state and no client JS. Reassign and
 * the pencil are drawn and disabled.
 *
 * Shared with the faculty Cohorts index (Figma 13728:149043): `href` says
 * where "View" goes, and `readOnly` drops every write affordance — Reassign,
 * the pencil and the faculty group's add disc — rather than showing a faculty
 * member controls that are disabled for a reason they cannot fix.
 */
export function CohortCard({
  cohort,
  href,
  readOnly = false,
}: {
  cohort: Cohort;
  href: string;
  readOnly?: boolean;
}) {
  const { title, pathwayTitle, startDate, endDate, capacityTotal, enrolled, faculty } = cohort;
  const { status } = cohort;
  const full = enrolled >= capacityTotal;
  // The schema forbids a zero capacity, but the read path should not divide by
  // a number it did not validate.
  const percent = capacityTotal > 0 ? Math.min(100, Math.round((enrolled / capacityTotal) * 100)) : 0;

  return (
    // justify-between plus the grid's default items-stretch pins the footer to
    // the bottom, so two cards in a row match height without a fixed 216px.
    <article className="flex flex-col justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-base font-semibold text-gray-900">{title}</h3>
            <Badge tone={COHORT_STATUS_TONES[status]}>{COHORT_STATUS_LABELS[status]}</Badge>
          </div>
          <p className="truncate text-sm text-gray-500">{pathwayTitle}</p>
        </div>

        <p className="flex items-center gap-2 text-sm text-gray-500">
          <Calendar className="size-4 shrink-0 text-gray-400" />
          {dateRangeLabel(startDate, endDate)}
        </p>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-gray-500">Capacity</span>
            <span className="flex items-center gap-2">
              <span className="text-sm font-medium text-gray-900">
                {enrolled}/{capacityTotal}
              </span>
              {full ? <Badge tone="yellow">Full</Badge> : null}
            </span>
          </div>
          <ProgressBar
            value={percent}
            label={`${enrolled} of ${capacityTotal} seats filled`}
            barClassName={full ? "bg-yellow-600" : undefined}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <hr className="border-gray-200" />
        <div className="flex items-center justify-between gap-2">
          <CohortFacultyGroup faculty={faculty} cohortTitle={title} canAdd={!readOnly} />
          <div className="flex shrink-0 items-center gap-3.5">
            {readOnly ? null : (
              <Button variant="link" size="sm" disabled className="px-0">
                Reassign
              </Button>
            )}
            <Link
              href={href}
              className="text-sm font-medium text-secondary-500 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
            >
              View
            </Link>
            {readOnly ? null : (
              <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${title}`}>
                <Edit02 className="size-5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
