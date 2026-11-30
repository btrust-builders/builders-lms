"use client";

import { useState } from "react";
import { Select } from "@/components/ui/select";
import type { SelectOption } from "@/lib/options";

/**
 * A select that submits its form on change — a list filter living in a GET
 * `<form>`, so its value travels in the URL beside `?q=` and the page stays a
 * server component.
 *
 * Client only for the one line that submits on change: a select that needs a
 * second click on a hidden button is not a filter anyone uses.
 *
 * Controlled because `Select` styles itself from `value`: uncontrolled it
 * reads as a grey placeholder whatever is chosen. The "all" option is `""`, so
 * it still does — which is the right reading for "no filter".
 *
 * The local state is the choice in flight, between the change and the page
 * load it triggers. A new `value` from the server always wins: a client
 * navigation that changes the URL (a sidebar link clearing every filter, a tab
 * link dropping one, Back) keeps this component mounted, and a select still
 * showing the old choice would resubmit it with the next filter change.
 */
export function FilterSelect({
  name,
  label,
  options,
  value,
  className = "w-44 shrink-0",
}: {
  name: string;
  /** The accessible name: "Filter by role", "Filter by cohort". */
  label: string;
  options: readonly SelectOption[];
  value: string;
  className?: string;
}) {
  const [current, setCurrent] = useState(value);
  // Adjusting state while rendering — React's pattern for following a prop
  // (react.dev, "Adjusting some state when a prop changes"), without the
  // stale frame an effect would paint first.
  const [applied, setApplied] = useState(value);
  if (value !== applied) {
    setApplied(value);
    setCurrent(value);
  }
  return (
    <Select
      name={name}
      aria-label={label}
      options={options}
      value={current}
      onChange={(event) => {
        setCurrent(event.currentTarget.value);
        event.currentTarget.form?.requestSubmit();
      }}
      containerClassName={className}
    />
  );
}
