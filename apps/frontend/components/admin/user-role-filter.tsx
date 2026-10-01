"use client";

import { useState } from "react";
import { Select } from "@/components/ui/select";
import { USER_ROLE_FILTER_OPTIONS } from "@/lib/validation/admin-options";

/**
 * The user directory's role filter, sitting where the other lists draw a
 * disabled Filter button.
 *
 * A named field in the search form, so `?role=` travels with `?q=`. Client
 * only for the one line that submits on change: a select that needs a second
 * click on a hidden button is not a filter anyone uses.
 *
 * Controlled because `Select` styles itself from `value`: uncontrolled it
 * reads as a grey placeholder whatever is chosen. "All roles" is `""`, so it
 * still does — which is the right reading for "no filter".
 */
export function UserRoleFilter({ value }: { value: string }) {
  const [role, setRole] = useState(value);
  return (
    <Select
      name="role"
      aria-label="Filter by role"
      options={USER_ROLE_FILTER_OPTIONS}
      value={role}
      onChange={(event) => {
        setRole(event.currentTarget.value);
        event.currentTarget.form?.requestSubmit();
      }}
      containerClassName="w-44 shrink-0"
    />
  );
}
