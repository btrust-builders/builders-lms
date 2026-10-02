"use client";

import { useId, useState } from "react";
import type { PersonOptionResponse } from "@builders-lms/api-types";
import { PickedPeopleGrid } from "@/components/admin/picked-people-grid";
import { SearchLg } from "@/components/icons";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { MAX_PICKER_MATCHES } from "@/lib/validation/group-options";

/**
 * The learner multi-select in Create Group — Figma 12489:74444.
 *
 * Shares `faculty-picker.tsx`'s shape and none of its data path. Same reasons
 * for the shape: the native Popover API rather than `DropdownMenu`, which is a
 * `role="menu"` that closes on focusout and would fight the search field above
 * the list; real `Checkbox` rows; and repeated hidden inputs read with
 * `formData.getAll`.
 *
 * The data path differs because the lists do. Faculty is a closed const the
 * client imports directly; learners live in a server fixture full of mutators,
 * so the roster arrives through an action the parent calls when the cohort
 * changes. That also means this component renders three states the faculty one
 * never needs: no cohort chosen, a cohort with no learners, and loading.
 *
 * Matches are capped. `faculty-picker`'s own docblock notes that past ~20 rows
 * a checkbox group wants to be a listbox instead; a forty-learner roster is
 * well past that, so this shows the first few and asks for a narrower search
 * rather than putting a whole cohort in the tab order.
 */
export function LearnerPicker({
  learners,
  selected,
  onChange,
  cohortChosen,
  loading,
}: {
  learners: readonly PersonOptionResponse[];
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  cohortChosen: boolean;
  loading: boolean;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const panelId = `learner-panel-${uid}`;
  const [query, setQuery] = useState("");

  const chosen = learners.filter((l) => selected.includes(l.id));
  const needle = query.trim().toLowerCase();
  const matches = learners.filter(
    (l) => l.name.toLowerCase().includes(needle) || l.email.toLowerCase().includes(needle),
  );
  const shown = matches.slice(0, MAX_PICKER_MATCHES);

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  const placeholder = !cohortChosen
    ? "Select a cohort first"
    : loading
      ? "Loading learners…"
      : learners.length === 0
        ? "This cohort has no learners yet"
        : "Search learners and select";

  return (
    <div className="flex flex-col gap-3">
      {chosen.map((person) => (
        <input key={person.id} type="hidden" name="learnerIds" value={person.id} />
      ))}

      <Input
        label="Search Learners"
        placeholder={placeholder}
        value={query}
        disabled={!cohortChosen || loading || learners.length === 0}
        onChange={(event) => setQuery(event.target.value)}
        leadingIcon={<SearchLg className="size-5 text-gray-500" />}
        popoverTarget={panelId}
        popoverTargetAction="show"
        aria-haspopup="true"
        aria-controls={panelId}
        // Its own anchor name — sharing one with the faculty picker would have
        // the two panels anchor to each other.
        containerClassName="[anchor-name:--learner-anchor]"
      />

      <div
        id={panelId}
        popover="auto"
        className="m-0 w-[410px] max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-white p-0 shadow-lg [position-anchor:--learner-anchor] [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block]"
      >
        {shown.length === 0 ? (
          <p className="px-4 py-3 text-sm text-gray-500">
            {needle ? `No learners match “${query.trim()}”.` : "No learners to show."}
          </p>
        ) : (
          <ul className="flex max-h-72 flex-col overflow-y-auto py-1">
            {shown.map((person) => (
              <li key={person.id}>
                <Checkbox
                  checked={selected.includes(person.id)}
                  onChange={() => toggle(person.id)}
                  label={
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm text-gray-700">{person.name}</span>
                      <span className="truncate text-xs text-gray-500">{person.email}</span>
                    </span>
                  }
                  className="w-full px-4 py-2 hover:bg-gray-50"
                />
              </li>
            ))}
          </ul>
        )}
        {matches.length > shown.length ? (
          <p className="border-t border-gray-200 px-4 py-2 text-xs text-gray-500">
            +{matches.length - shown.length} more — keep typing to narrow it down
          </p>
        ) : null}
      </div>

      <PickedPeopleGrid
        people={chosen.map((l) => ({ id: l.id, name: l.name, secondary: l.email }))}
        onRemove={toggle}
      />
    </div>
  );
}
