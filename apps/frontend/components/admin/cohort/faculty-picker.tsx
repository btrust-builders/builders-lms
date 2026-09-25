"use client";

import { useId, useState } from "react";
import { SearchLg, X } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { FACULTY_OPTIONS, type FacultyOption } from "@/lib/data/faculty";

/**
 * The faculty multi-select — Figma 12489:75184 (the popover) and 12489:75054
 * (the chosen list beneath it).
 *
 * NOT built on `components/ui/dropdown-menu.tsx`, though it is the obvious
 * candidate. That primitive is a `role="menu"`: it closes on select, moves
 * focus to the first item on open, and closes on focusout — and a search field
 * above the list trips the last one immediately. Bending it would mean a search
 * slot, a checkbox item kind, a don't-close-on-select flag and suppressing the
 * focus move: four changes to a primitive that every row menu in the admin
 * shares. So this uses the same native Popover API directly and stays 60 lines.
 *
 * The rows are real `Checkbox`es rather than a hand-rolled `role="listbox"`.
 * The comp draws square checkboxes, `Checkbox` already gives the Square /
 * CheckSquare swap, keyboard activation and the focus ring, and a checkbox
 * group has no keyboard model to get subtly wrong. The trade: Tab steps through
 * every row. With five entries that is right; past ~20 it would want a listbox.
 *
 * This opens from inside a `<dialog>`, so both are in the top layer. Verified
 * in Chrome: the panel paints above the dialog, and Escape and outside-click
 * close the popover only, leaving the dialog open.
 */
export function FacultyPicker({
  selected,
  onChange,
}: {
  selected: readonly string[];
  onChange: (ids: string[]) => void;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const panelId = `faculty-panel-${uid}`;
  const [query, setQuery] = useState("");

  const chosen = FACULTY_OPTIONS.filter((f) => selected.includes(f.id));
  // The list is a constant — there is nothing to search on the server.
  const matches = FACULTY_OPTIONS.filter((f) =>
    f.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  return (
    <div className="flex flex-col gap-3">
      {/* Every pick is one hidden input, read with formData.getAll — the shape
          token-input.tsx already established. */}
      {chosen.map((person) => (
        <input key={person.id} type="hidden" name="facultyIds" value={person.id} />
      ))}

      <Input
        label="Faculty"
        placeholder="Search faculty and select"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        leadingIcon={<SearchLg className="size-5 text-gray-500" />}
        popoverTarget={panelId}
        popoverTargetAction="show"
        aria-haspopup="true"
        aria-controls={panelId}
        containerClassName="[anchor-name:--faculty-anchor]"
      />

      <div
        id={panelId}
        popover="auto"
        className="m-0 w-[var(--faculty-width,410px)] rounded-lg border border-gray-200 bg-white p-0 shadow-lg [position-anchor:--faculty-anchor] [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block]"
      >
        {matches.length === 0 ? (
          <p className="px-4 py-3 text-sm text-gray-500">No faculty match “{query.trim()}”.</p>
        ) : (
          <ul className="flex max-h-56 flex-col overflow-y-auto py-1">
            {matches.map((person) => (
              <li key={person.id}>
                <Checkbox
                  checked={selected.includes(person.id)}
                  onChange={() => toggle(person.id)}
                  label={person.name}
                  className="w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {chosen.length > 0 ? <ChosenFaculty chosen={chosen} onRemove={toggle} /> : null}
    </div>
  );
}

/** The comp's two-column list of picked faculty, each with a red remove ×. */
function ChosenFaculty({
  chosen,
  onRemove,
}: {
  chosen: readonly FacultyOption[];
  onRemove: (id: string) => void;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3">
      {chosen.map((person) => (
        <li key={person.id} className="flex items-center gap-2">
          <Avatar name={person.name} className="size-8 text-xs" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-gray-900">{person.name}</span>
            <span className="truncate text-xs text-gray-500">{person.role}</span>
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${person.name}`}
            onClick={() => onRemove(person.id)}
            className="text-red-300 hover:text-red-500"
          >
            <X className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
