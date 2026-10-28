import { CohortFilterSelect } from "@/components/faculty/cohort/cohort-filter-form";
import { Download01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FilterSelect } from "@/components/ui/filter-select";
import { groupLabeller } from "@/lib/group-display";
import type { CohortRef } from "@/lib/types/cohorts";
import type { GroupRow } from "@/lib/types/groups";

/**
 * The faculty Analytics filter row — Figma 13728:161137: cohort and homegroup
 * as one GET form, so `?cohort=` and `?group=` travel in the URL and the page
 * stays a server component (the `CohortFilterForm` device).
 *
 * `groups` are those of the applied cohort, or all of the caller's. A cohort
 * change submits the stale `group` with it; the page drops a group outside
 * the new cohort, so the pair cannot disagree. The comp's "This week" select
 * is not drawn: nothing is recorded per week. Export report is drawn
 * disabled — there is nothing to export that the page does not show.
 */
export function AnalyticsFilters({
  cohorts,
  groups,
  cohort,
  group,
}: {
  cohorts: readonly CohortRef[];
  groups: readonly GroupRow[];
  cohort: string | undefined;
  group: string | undefined;
}) {
  const label = groupLabeller(groups);
  return (
    <div className="flex items-center gap-3">
      <form method="get" action="/dashboard/analytics" className="flex items-center gap-3">
        <CohortFilterSelect cohorts={cohorts} value={cohort} />
        <FilterSelect
          name="group"
          label="Filter by homegroup"
          options={[
            { value: "", label: "All homegroups" },
            ...groups.map((g) => ({ value: g.slug, label: label(g) })),
          ]}
          value={group ?? ""}
        />
      </form>
      <Button size="sm" disabled className="ml-auto">
        <Download01 className="size-5" />
        Export report
      </Button>
    </div>
  );
}
