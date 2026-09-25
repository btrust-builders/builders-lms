"use client";

import { ChevronDown } from "@/components/icons";
import { Input } from "@/components/ui/input";
import { MAX_CAPACITY, MIN_CAPACITY } from "@/lib/validation/cohort-options";


/**
 * The Capacity field with the comp's stacked chevrons — Figma 12489:74924
 * (Create Cohort) and 12489:74444 / 74720 (Create Group, Auto-generate).
 *
 * `type="number"` is kept for the mobile keypad and the browser's own
 * validation, but its native spinner is suppressed: Chrome's and Safari's are
 * tiny stacked triangles that only appear on hover, sit flush inside the
 * padding box and cannot be restyled, and Firefox's differ again. None of them
 * is the control the design draws.
 *
 * The up arrow is `ChevronDown` rotated rather than a new glyph. There is no
 * `ChevronUp` in components/icons, and that file's rule is that nothing in it
 * is authored by hand — path data is lifted from exports. accordion.tsx:75 sets
 * the same precedent.
 */
export function CapacityInput({
  value,
  onChange,
  error,
  label = "Capacity",
  min = MIN_CAPACITY,
  max = MAX_CAPACITY,
}: {
  value: number;
  /**
   * The state setter itself, not a `(next: number) => void`. The chevrons have
   * to step from the previous value, and reading `value` out of props means
   * three clicks batched into one tick all compute from the same stale number
   * — measured: 1 + 1 + 1 left it at 1. Passing the setter lets `step` use the
   * updater form, which is the only thing that composes.
   */
  onChange: React.Dispatch<React.SetStateAction<number>>;
  error?: string;
  /** Groups label theirs "Capacity (Optional)". */
  label?: string;
  /**
   * Bounds are props because the two sections disagree about them and should:
   * a cohort may hold 500 people, a study group may not. Defaults keep the
   * Create Cohort call site unchanged.
   */
  min?: number;
  max?: number;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const step = (delta: number) => onChange((prev) => clamp(prev + delta));

  const chevron =
    "flex h-3.5 w-5 items-center justify-center rounded text-gray-400 hover:text-gray-700 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-secondary-500";

  return (
    <Input
      type="number"
      name="capacity"
      label={label}
      inputMode="numeric"
      min={min}
      max={max}
      value={value}
      error={error}
      onChange={(event) => {
        // An empty box is a legitimate intermediate state while typing, so it
        // floors to the minimum rather than becoming NaN.
        const next = event.target.valueAsNumber;
        onChange(Number.isNaN(next) ? min : clamp(next));
      }}
      className="[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      trailingAdornment={
        <span className="flex flex-col">
          <button
            type="button"
            aria-label="Increase capacity"
            disabled={value >= max}
            onClick={() => step(1)}
            className={chevron}
          >
            <ChevronDown className="size-4 rotate-180" />
          </button>
          <button
            type="button"
            aria-label="Decrease capacity"
            disabled={value <= min}
            onClick={() => step(-1)}
            className={chevron}
          >
            <ChevronDown className="size-4" />
          </button>
        </span>
      }
    />
  );
}
