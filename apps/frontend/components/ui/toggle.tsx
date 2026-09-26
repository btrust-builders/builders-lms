"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface ToggleProps {
  checked: boolean;
  /**
   * Makes the switch a real form field. A checked box submits `"on"`, which is
   * what a server action reading `formData.get(name) !== null` expects — so a
   * caller inside a `<form action>` should pass this rather than mirroring the
   * value into a hidden input beside it.
   */
  name?: string;
  onChange: (checked: boolean) => void;
  /** Visible text beside the switch, e.g. "Published". */
  label: string;
  disabled?: boolean;
  /**
   * The bordered pill suits a one-word label like "Published". The wizard's
   * curriculum step labels its switch with a whole sentence, which as a pill
   * would be a bordered box most of a column wide, so that one opts out and
   * lets the switch sit at the end of the row instead.
   */
  bordered?: boolean;
}

/**
 * The switch used by the pathway and cohort publish headers, the Create
 * Cohort and Create Group dialogs, the wizard's curriculum step and the
 * Integrations connect dialog (first drawn as Figma 12489:80605).
 *
 * A real checkbox under a drawn track, so it is keyboard operable and announced
 * as a switch without reimplementing any of that.
 *
 * THE RE-ASSERT, and why it is here rather than at a call site: React resets a
 * `<form action>`'s fields once the action settles, INCLUDING on a validation
 * failure. For this checkbox the reset restores the `checked` attribute it was
 * mounted with, and React does not write the property back because its own
 * value has not changed between the pre-submit and post-settle renders — so
 * there is no diff to flush. The drawn track still reads from `checked` and is
 * correct, and the submitted value is correct, but the real `<input>`
 * underneath is stale: **a screen reader announces the opposite of what is on
 * screen.**
 *
 * Measured in the Integrations connect dialog — track `gray-300` and knob left
 * while `input.checked === true`. It was already live in Create Cohort's "Add
 * Faculty" switch, which sits in a `<form action>` too. This is the same
 * mechanism as the `<select>` re-assert in `create-cohort-dialog.tsx`: React
 * renders no `checked`/`selected` attribute for a controlled field, so after a
 * reset there is nothing to restore from and nothing to trigger a write.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
  bordered = true,
  name,
}: ToggleProps) {
  const ref = useRef<HTMLInputElement>(null);
  // No dependency array on purpose, and `[checked]` would NOT work: the reset
  // is precisely the case where `checked` did not change, so an effect keyed on
  // it would skip the one render that needs it. The reset happens outside
  // React's knowledge, so the check runs after every render — one comparison,
  // and a write only when they have diverged.
  useEffect(() => {
    const input = ref.current;
    if (input && input.checked !== checked) input.checked = checked;
  });

  return (
    <label
      className={cn(
        "flex items-center gap-2",
        bordered
          ? "inline-flex rounded-lg border border-gray-300 bg-white px-3 py-2 shadow-xs"
          : "w-full justify-between",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <span className="text-sm font-medium text-gray-700">{label}</span>
      <input
        ref={ref}
        name={name}
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary-500",
          checked ? "bg-secondary-500" : "bg-gray-300",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-white transition-all",
            checked ? "left-[18px]" : "left-0.5",
          )}
        />
      </span>
    </label>
  );
}
