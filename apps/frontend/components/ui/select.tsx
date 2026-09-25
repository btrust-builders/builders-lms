"use client";

import { useId } from "react";
import { Field, describedBy } from "@/components/ui/field";
import { ChevronDown } from "@/components/icons";
import { cn } from "@/lib/utils";

import type { SelectOption } from "@/lib/options";

/** Re-exported so `Select`'s own callers need only one import. */
export type { SelectOption };

export interface SelectProps
  extends Omit<React.ComponentProps<"select">, "children"> {
  label?: string;
  error?: string;
  placeholder?: string;
  options: readonly SelectOption[];
  /**
   * Icon shown at the left of the closed control. A native <select> cannot
   * render markup inside <option>, so the parent controls this and swaps it to
   * reflect the current value — which is all the design ever shows.
   */
  leadingIcon?: React.ReactNode;
  containerClassName?: string;
  /** Value came from the invite or was auto-detected — Figma tints these #F9FAFB. */
  prefilled?: boolean;
}

/** A native <select> in the shared <Field> shell, so keyboard and mobile behaviour come free. */
export function Select({
  label,
  error,
  placeholder,
  options,
  leadingIcon,
  containerClassName,
  prefilled,
  className,
  id,
  value,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const isPlaceholder = value === "" || value === undefined;

  return (
    <Field
      id={selectId}
      label={label}
      error={error}
      prefilled={prefilled}
      disabled={props.disabled}
      leadingIcon={leadingIcon}
      trailing={<ChevronDown className="size-5 text-gray-500" />}
      className={containerClassName}
    >
      <select
        id={selectId}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(selectId, error)}
        className={cn(
          "min-w-0 flex-1 appearance-none bg-transparent text-base outline-none",
          isPlaceholder ? "text-gray-500" : "text-primary-500",
          className,
        )}
        {...props}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
