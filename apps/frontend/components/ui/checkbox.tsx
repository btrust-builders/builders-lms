"use client";

import { useId } from "react";
import { CheckSquare, Square } from "@/components/icons";
import { FieldError, describedBy } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export interface CheckboxProps
  extends Omit<React.ComponentProps<"input">, "type"> {
  /** A node, not a string, so the label can contain the Terms link. */
  label?: React.ReactNode;
  error?: string;
}

/**
 * Checkbox matching Figma's "check-square" icon treatment (node 11711:87790).
 *
 * The real <input> stays in the DOM (visually hidden) so it remains a genuine
 * form control — FormData, keyboard activation and screen readers all work.
 * The two icons are direct siblings of the input so Tailwind's `peer-checked:`
 * can swap them; nesting them any deeper would put them out of the peer's
 * reach.
 */
export function Checkbox({ label, error, className, id, ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const iconBase =
    "size-6 shrink-0 rounded-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-secondary-500";

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={checkboxId}
        className={cn(
          "inline-flex cursor-pointer items-center gap-2 text-base text-gray-500",
          className,
        )}
      >
        <input
          type="checkbox"
          id={checkboxId}
          className="peer sr-only"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(checkboxId, error)}
          {...props}
        />
        <Square
          className={cn(iconBase, "text-gray-300 peer-checked:hidden")}
        />
        <CheckSquare
          className={cn(iconBase, "hidden text-secondary-500 peer-checked:block")}
        />
        {label && <span>{label}</span>}
      </label>
      <FieldError id={checkboxId} error={error} />
    </div>
  );
}
