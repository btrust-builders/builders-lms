"use client";

import { cn } from "@/lib/utils";

export interface FieldProps {
  id: string;
  label?: string;
  error?: string;
  /** Value came from the invite or was auto-detected — Figma tints these #F9FAFB. */
  prefilled?: boolean;
  disabled?: boolean;
  leadingIcon?: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
  /** Classes for the bordered control box. `className` styles the wrapper, so
      anything touching the border, height or shadow has to come through here. */
  controlClassName?: string;
  children: React.ReactNode;
}

/**
 * The label + 44px control shell + error footer shared by Input and Select
 * (Figma "Input field", node 1091:63798).
 *
 * Extracted because the two render interleaved on the profile step, so any
 * drift in the border, focus ring or height is immediately visible side by
 * side.
 */
export function Field({
  id,
  label,
  error,
  prefilled = false,
  disabled = false,
  leadingIcon,
  trailing,
  className,
  controlClassName,
  children,
}: FieldProps) {
  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <div
        className={cn(
          "flex h-11 items-center gap-2 rounded-lg border px-3.5 shadow-xs",
          "focus-within:ring-4",
          prefilled ? "bg-gray-50" : "bg-white",
          error
            ? "border-red-500 focus-within:ring-red-500/15"
            : "border-gray-300 focus-within:border-secondary-500 focus-within:ring-secondary-500/15",
          disabled && "cursor-not-allowed",
          controlClassName,
        )}
      >
        {leadingIcon && <span className="flex shrink-0 items-center">{leadingIcon}</span>}
        {children}
        {trailing && <span className="flex shrink-0 items-center">{trailing}</span>}
      </div>
      <FieldError id={id} error={error} />
    </div>
  );
}

/** The error message slot, also used by Checkbox. */
export function FieldError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${id}-error`} className="text-sm text-red-600">
      {error}
    </p>
  );
}

/** `aria-describedby` target for a field, when it has an error to point at. */
export const describedBy = (id: string, error?: string) =>
  error ? `${id}-error` : undefined;
