import { Calendar, FileQuestion02, Loading02, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { plural, shareOf } from "@/lib/analytics-display";
import { currentWeek, dateRangeLabel } from "@/lib/cohort-display";
import type { FacultyCohortSummary } from "@/lib/types/faculty-dashboard";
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
 * View students and View cohort are drawn and disabled: neither faculty page
 * exists yet. The pathway name is drawn underlined, as a link would be, but is
 * plain text until the faculty pathway page exists to link to.
 */
export function CohortSummaryCard({ cohort }: { cohort: FacultyCohortSummary }) {
  const week = cohort.status === "live" ? currentWeek(cohort.startDate) : null;
  const delta = cohort.progressChange;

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
              Pathway: <span className="underline">{cohort.pathwayTitle}</span>
            </p>
            <p className="flex items-center gap-2 text-gray-500">
              <Calendar className="size-4 shrink-0 text-gray-400" />
              {dateRangeLabel(cohort.startDate, cohort.endDate)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge tone={COHORT_STATUS_TONES[cohort.status]}>{STATUS_LABEL[cohort.status]}</Badge>
          <Button variant="secondary" size="sm" disabled>
            View students
          </Button>
          <Button size="sm" disabled>
            View cohort
          </Button>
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
          value={String(cohort.pendingReviews)}
          valueTone="warning"
          caption={`${shareOf(cohort.pendingReviews, cohort.enrolled)}% of all students`}
          icon={FileQuestion02}
          tone="yellow"
        />
        <StatCard
          label="Average Progress"
          value={`${cohort.averageProgress}%`}
          change={
            delta
              ? { value: `${delta > 0 ? "+" : ""}${delta}`, direction: delta > 0 ? "up" : "down" }
              : undefined
          }
          caption="Overall completion"
          icon={Loading02}
          tone="green"
        />
      </div>
    </Card>
  );
}
