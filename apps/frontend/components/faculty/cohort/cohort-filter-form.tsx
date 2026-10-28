import { FilterSelect } from "@/components/ui/filter-select";
import type { CohortRef } from "@/lib/types/cohorts";

/**
 * The "Filter by cohort" select a faculty roster carries — My Students and a
 * pathway's Roster — as a GET form, so `?cohort=` travels in the URL and the
 * page stays a server component. `hidden` keeps the page's other selections
 * (a pathway's `mode` and `tab`) across the submit.
 */
export function CohortFilterForm({
  action,
  cohorts,
  value,
  hidden = {},
}: {
  action: string;
  cohorts: readonly CohortRef[];
  value: string | undefined;
  hidden?: Record<string, string>;
}) {
  return (
    <form method="get" action={action}>
      {Object.entries(hidden).map(([name, v]) => (
        <input key={name} type="hidden" name={name} value={v} />
      ))}
      <CohortFilterSelect cohorts={cohorts} value={value} />
    </form>
  );
}

/** The select alone, for a form that filters on more than the cohort. */
export function CohortFilterSelect({
  cohorts,
  value,
}: {
  cohorts: readonly CohortRef[];
  value: string | undefined;
}) {
  return (
    <FilterSelect
      name="cohort"
      label="Filter by cohort"
      options={[
        { value: "", label: "All cohorts" },
        ...cohorts.map((c) => ({ value: c.slug, label: c.title })),
      ]}
      value={value ?? ""}
    />
  );
}
