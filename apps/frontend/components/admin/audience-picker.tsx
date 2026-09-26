"use client";

import { useId, useState } from "react";
import { SearchLg, X } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  AUDIENCE_LABELS,
  AUDIENCE_TONES,
  toggleAudience,
  type AudienceLabel,
} from "@/lib/validation/admin-options";

/**
 * Who a notice or an event goes to — Figma 12489:92444, shared by the Post a
 * notice and Schedule Event modals.
 *
 * This is the control the Post Notice dialog has been drawing inert since the
 * admin dashboard shipped. The blocker recorded at the time — that it "needs
 * the list of cohorts, pathways and roles" — was an overstatement: the frame
 * is a search box over six fixed checkbox rows of role labels, and needs no
 * data source at all.
 *
 * Built on the native Popover API rather than `components/ui/dropdown-menu`,
 * for the fifth time and the same reason each time: that primitive is a
 * `role="menu"` which closes on select, focuses its first item on open, and
 * closes on focusout — and a search field above the list trips the last one
 * immediately. `faculty-picker.tsx` and `learner-picker.tsx` document it too.
 *
 * Not `ChipGroup` either (a `role="radiogroup"`, single-select, one hidden
 * input) and not `TokenInput` (a free-text tokeniser with no closed
 * vocabulary). What they share with this is chip markup, and two instances of
 * that is not a pattern.
 */
export function AudiencePicker({
  selected,
  onChange,
  error,
}: {
  selected: readonly AudienceLabel[];
  onChange: (next: AudienceLabel[]) => void;
  error?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const panelId = `audience-panel-${uid}`;
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const matches = AUDIENCE_LABELS.filter((label) => label.toLowerCase().includes(needle));

  return (
    <div className="flex flex-col gap-3">
      {/* One repeated field per checked box, read with `getAll` — the shape
          `inviteUsers` already uses for its email chips. */}
      {selected.map((label) => (
        <input key={label} type="hidden" name="audience" value={label} />
      ))}

      <Input
        label="Audience"
        placeholder="Search and select audience label"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        leadingIcon={<SearchLg className="size-5 text-gray-500" />}
        error={error}
        popoverTarget={panelId}
        popoverTargetAction="show"
        aria-haspopup="true"
        aria-controls={panelId}
        // Its own anchor name — two pickers sharing one would anchor to each
        // other when both are mounted in the same dialog.
        containerClassName="[anchor-name:--audience-anchor]"
      />

      <div
        id={panelId}
        popover="auto"
        className="m-0 w-[410px] max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-white p-0 shadow-lg [position-anchor:--audience-anchor] [position-area:block-end_span-inline-end] [position-try-fallbacks:flip-block]"
      >
        {matches.length === 0 ? (
          <p className="px-4 py-3 text-sm text-gray-500">No audience matches “{query.trim()}”.</p>
        ) : (
          <ul className="flex max-h-72 flex-col overflow-y-auto py-1">
            {matches.map((label) => (
              <li key={label}>
                <Checkbox
                  checked={selected.includes(label)}
                  onChange={() => onChange(toggleAudience(selected, label))}
                  label={label}
                  className="w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected.length > 0 ? (
        // Wrapping inline, which is what gives the filled Post Notice modal
        // its second chip row and the 60px it is taller than the empty one.
        <ul className="flex flex-wrap gap-2">
          {selected.map((label) => (
            <li key={label}>
              <Badge tone={AUDIENCE_TONES[label]} className="gap-1 pr-1">
                {label}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${label}`}
                  onClick={() => onChange(toggleAudience(selected, label))}
                  className="size-4 text-current opacity-70 hover:opacity-100"
                >
                  <X className="size-3" />
                </Button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
