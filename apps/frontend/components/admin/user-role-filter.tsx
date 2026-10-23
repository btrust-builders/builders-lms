import { FilterSelect } from "@/components/ui/filter-select";
import { USER_ROLE_FILTER_OPTIONS } from "@/lib/validation/admin-options";

/**
 * The user directory's role filter, sitting where the other lists draw a
 * disabled Filter button. A named field in the search form, so `?role=`
 * travels with `?q=`.
 */
export function UserRoleFilter({ value }: { value: string }) {
  return (
    <FilterSelect name="role" label="Filter by role" options={USER_ROLE_FILTER_OPTIONS} value={value} />
  );
}
