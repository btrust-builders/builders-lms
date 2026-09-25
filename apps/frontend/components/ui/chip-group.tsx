"use client";

import { useRef } from "react";
import { FieldError } from "@/components/ui/field";
import type { SelectOption } from "@/lib/options";
import { cn } from "@/lib/utils";

export interface ChipGroupProps {
  /** Form field name — a hidden input carries the value. */
  name: string;
  label: string;
  /**
   * Value and label are separate so what is stored is a key, never display
   * copy. The wizard persists its draft, so a chip labelled straight into state
   * would mean a Figma copy tweak silently invalidating every saved draft.
   */
  options: readonly SelectOption[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * Single-select chips — the notice's Type and the invite's Role
 * (Figma 12489:72094 and 12489:92090).
 *
 * DESIGN NOTE: the comps draw every chip identically tinted and never show a
 * selected one, so the resting state below is exactly what Figma draws and the
 * selection is additive — a `secondary-500` border and `secondary-600` label.
 * Confirmed with the user rather than guessed.
 *
 * Radio semantics, not buttons: exactly one value is chosen, so a radiogroup is
 * what a screen reader should hear, and arrow keys should move between options
 * with only one tab stop for the group.
 */
export function ChipGroup({ name, label, options, value, onChange, error }: ChipGroupProps) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex w-full flex-col gap-1.5">
      <span id={`${name}-label`} className="text-sm font-medium text-gray-700">
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={`${name}-label`} className="flex flex-wrap gap-1.5">
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              // Roving tabindex: the group is one stop, arrows move within it.
              // Both call sites seed a value, so the selected chip always exists.
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cn(
                "rounded-lg border bg-secondary-25 px-3.5 py-2 shadow-xs",
                "text-sm font-medium",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
                selected
                  ? "border-secondary-500 text-secondary-600"
                  : "border-gray-300 text-gray-700 hover:border-gray-400",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <input type="hidden" name={name} value={value} />
      <FieldError id={name} error={error} />
    </div>
  );
}
