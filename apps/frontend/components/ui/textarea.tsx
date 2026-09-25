import { FieldError, describedBy } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export interface TextareaProps extends React.ComponentProps<"textarea"> {
  label?: string;
  error?: string;
  /** Muted line under the box, e.g. "Paste multiple emails for bulk invite". */
  hint?: string;
  containerClassName?: string;
}

/**
 * Multi-line input — Figma "Textarea input field" (1238:440), used for the
 * notice message and the invite's custom message.
 *
 * Deliberately not built on `Field`: that shell is a fixed 44px row for a
 * single line. The border, radius, shadow and focus ring are copied from it so
 * the two cannot drift, but the box has to grow.
 */
export function Textarea({
  id,
  label,
  error,
  hint,
  className,
  containerClassName,
  ...props
}: TextareaProps) {
  const fieldId = id ?? props.name;
  return (
    <div className={cn("flex w-full flex-col gap-1.5", containerClassName)}>
      {label && (
        <label htmlFor={fieldId} className="text-sm font-medium text-gray-700">
          {label}
        </label>
      )}
      <textarea
        id={fieldId}
        aria-describedby={describedBy(fieldId ?? "", error)}
        aria-invalid={error ? true : undefined}
        className={cn(
          "w-full resize-none rounded-lg border px-3.5 py-2.5 shadow-xs",
          "text-base leading-6 text-primary-500 placeholder:text-gray-500",
          "focus:ring-4 focus:outline-none",
          error
            ? "border-red-500 focus:ring-red-500/15"
            : "border-gray-300 focus:border-secondary-500 focus:ring-secondary-500/15",
          className,
        )}
        {...props}
      />
      {error ? (
        <FieldError id={fieldId ?? ""} error={error} />
      ) : hint ? (
        <p className="text-sm text-gray-400">{hint}</p>
      ) : null}
    </div>
  );
}
