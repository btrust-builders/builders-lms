import { CohortPublishSwitch } from "@/components/admin/cohort/cohort-publish-switch";
import { Edit02, Trash01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { dateRangeLabel } from "@/lib/cohort-display";
import type { Cohort } from "@/lib/types/cohorts";
import { COHORT_STATUS_LABELS, COHORT_STATUS_TONES } from "@/lib/validation/cohort-options";

/**
 * The block above the KPI row on the cohort detail page — Figma 12489:90473.
 *
 * Supplies the page's `<h1>`, because `AppTopbar` renders none in `back` mode.
 *
 * Unlike the pathway header there is no publish caret beside the switch: the
 * comp does not draw one, which also sidesteps the switch-plus-menu duplication
 * that slice flagged to the designer.
 *
 * `actions` is the right-hand controls, and it is REQUIRED: the admin set
 * includes a live publish switch, so a caller that forgot to pass its own
 * must not inherit it. The admin page passes `AdminCohortActions`; the faculty
 * detail passes its disabled pair.
 */
export function CohortHeader({ cohort, actions }: { cohort: Cohort; actions: React.ReactNode }) {
  const { status } = cohort;
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          {/* The token is Semibold; the comp's Display xs here is Medium. */}
          <h1 className="font-display text-display-xs font-medium text-gray-900">{cohort.title}</h1>
          <Badge tone={COHORT_STATUS_TONES[status]}>{COHORT_STATUS_LABELS[status]}</Badge>
        </div>
        <p className="text-sm text-gray-500">
          {dateRangeLabel(cohort.startDate, cohort.endDate)} • {cohort.enrolled} learners •{" "}
          {cohort.faculty.length} Faculty
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">{actions}</div>
    </div>
  );
}

/** The admin detail's publish switch, Edit and Archive. */
export function AdminCohortActions({ cohort }: { cohort: Cohort }) {
  return (
    <>
      <CohortPublishSwitch cohortSlug={cohort.slug} published={cohort.published} />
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
    </>
  );
}
