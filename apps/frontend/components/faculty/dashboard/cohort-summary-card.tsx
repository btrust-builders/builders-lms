import Link from "next/link";
import { Calendar, FileQuestion02, Loading02, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { plural, shareOf } from "@/lib/analytics-display";
import { AVERAGE_PROGRESS_CAPTION, currentWeek, dateRangeLabel } from "@/lib/cohort-display";
import type { Cohort } from "@/lib/types/cohorts";
import {
  COHORT_STATUS_LABELS,
  COHORT_STATUS_TONES,
  type CohortStatus,
} from "@/lib/validation/cohort-options";

/** The comp's word for a live cohort, from the faculty member's side of it. */
const STATUS_LABEL: Record<CohortStatus, string> = {
  ...COHORT_STATUS_LABELS,
  live: "Active Cohort",
};

/**
 * The cohort summary at the top of the faculty dashboard — Figma 13728:147438:
 * the cohort's name, week, pathway and dates over three metric tiles.
 *
 * The tiles are `StatCard`s; the comp draws them from the same "Metric item
 * Btrust" component the admin tiles use. "80% of all students" in the comp does
 * not follow from 20 of 35, so the caption is computed (lesson 38).
 *
 * The cohort and its average progress are real (`/faculty/cohorts/{slug}`;
 * `null` when that read failed, drawn as "—"); `pendingReviews` is still a
 * fixture — there are no submissions. The comp's "+2" progress delta is left
 * out: no past value is recorded to compare with. The pathway name links to
 * the faculty pathway page.
 */
export function CohortSummaryCard({
  cohort,
  averageProgress,
  pendingReviews,
}: {
  cohort: Cohort;
  averageProgress: number | null;
  pendingReviews: number;
}) {
  const week = cohort.status === "live" ? currentWeek(cohort.startDate) : null;

  return (
    <Card className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-semibold text-gray-900">{cohort.title}</h2>
            {week !== null ? <Badge>Current week: {week}</Badge> : null}
          </div>
          <div className="flex items-center gap-4 text-sm">
            <p className="text-gray-600">
              Pathway:{" "}
              <Link
                href={`/dashboard/pathways/${encodeURIComponent(cohort.pathwaySlug)}`}
                className="underline hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
              >
                {cohort.pathwayTitle}
              </Link>
            </p>
            <p className="flex items-center gap-2 text-gray-500">
              <Calendar className="size-4 shrink-0 text-gray-400" />
              {dateRangeLabel(cohort.startDate, cohort.endDate)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone={COHORT_STATUS_TONES[cohort.status]}>{STATUS_LABEL[cohort.status]}</Badge>
          <ButtonLink
            href={`/dashboard/students?cohort=${encodeURIComponent(cohort.slug)}`}
            variant="secondary"
            size="sm"
          >
            View students
          </ButtonLink>
          <ButtonLink href={`/dashboard/cohorts/${cohort.slug}`} size="sm">
            View cohort
          </ButtonLink>
        </div>
      </div>

      <hr className="border-gray-200" />

      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="Total Students"
          value={String(cohort.enrolled)}
          caption={`Capacity of ${plural(cohort.capacityTotal, "student")}`}
          icon={Users01}
          tone="blue"
        />
        <StatCard
          label="Submissions Pending Review"
          value={String(pendingReviews)}
          valueTone="warning"
          caption={`${shareOf(pendingReviews, cohort.enrolled)}% of all students`}
          icon={FileQuestion02}
          tone="yellow"
        />
        <StatCard
          label="Average Progress"
          value={averageProgress === null ? "—" : `${averageProgress}%`}
          caption={AVERAGE_PROGRESS_CAPTION}
          icon={Loading02}
          tone="green"
        />
      </div>
    </Card>
  );
}
