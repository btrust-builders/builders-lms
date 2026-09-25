import { CohortPublishSwitch } from "@/components/admin/cohort/cohort-publish-switch";
import { Edit02, Trash01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cohortStatus, dateRangeLabel } from "@/lib/cohort-display";
import type { CohortRow } from "@/lib/types/cohorts";
import { COHORT_STATUS_LABELS, COHORT_STATUS_TONES } from "@/lib/validation/cohort-options";

/**
 * The block above the KPI row on the cohort detail page — Figma 12489:90473.
 *
 * Supplies the page's `<h1>`, because `AdminTopbar` renders none in `back` mode.
 *
 * Unlike the pathway header there is no publish caret beside the switch: the
 * comp does not draw one, which also sidesteps the switch-plus-menu duplication
 * that slice flagged to the designer.
 */
export function CohortHeader({
  cohort,
  learnerCount,
  facultyCount,
}: {
  cohort: CohortRow;
  learnerCount: number;
  facultyCount: number;
}) {
  const status = cohortStatus(cohort);
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          {/* The token is Semibold; the comp's Display xs here is Medium. */}
          <h1 className="font-display text-display-xs font-medium text-gray-900">{cohort.title}</h1>
          <Badge tone={COHORT_STATUS_TONES[status]}>{COHORT_STATUS_LABELS[status]}</Badge>
        </div>
        <p className="text-sm text-gray-500">
          {dateRangeLabel(cohort.startDate, cohort.endDate)} • {learnerCount} learners •{" "}
          {facultyCount} Faculty
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <CohortPublishSwitch cohortId={cohort.id} published={cohort.published} />
        <Button variant="secondary" size="icon" disabled aria-label="Edit cohort">
          <Edit02 className="size-5" />
        </Button>
        {/* Disabled for two reasons, and the second is the stronger: no
            confirmation dialog is drawn for a destructive action, and there is
            no Archived pill — so a successful archive would leave the cohort
            still rendering as Live with no way to find it again. Both raised
            with the designer. */}
        <Button variant="danger" size="sm" disabled>
          <Trash01 />
          Archive
        </Button>
      </div>
    </div>
  );
}
