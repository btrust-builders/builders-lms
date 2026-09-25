"use client";

import { useId } from "react";
import { Field, describedBy } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export interface InputProps extends Omit<React.ComponentProps<"input">, "size"> {
  label?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingAdornment?: React.ReactNode;
  containerClassName?: string;
  /** Classes for the bordered box itself — height, border, shadow. */
  controlClassName?: string;
  /** Value came from the invite or was auto-detected — Figma tints these #F9FAFB. */
  prefilled?: boolean;
}

/** Text field. Shell and label come from <Field>. */
export function Input({
  label,
  error,
  leadingIcon,
  trailingAdornment,
  containerClassName,
  controlClassName,
  prefilled,
  className,
  id,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <Field
      id={inputId}
      label={label}
      error={error}
      prefilled={prefilled}
      disabled={props.disabled}
      leadingIcon={leadingIcon}
      trailing={trailingAdornment}
      className={containerClassName}
      controlClassName={controlClassName}
    >
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(inputId, error)}
        className={cn(
          "min-w-0 flex-1 bg-transparent text-base text-primary-500 outline-none",
          "placeholder:text-gray-500 disabled:cursor-not-allowed",
          className,
        )}
        {...props}
      />
    </Field>
  );
}
