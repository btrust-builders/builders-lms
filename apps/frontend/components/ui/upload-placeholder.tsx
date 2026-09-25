import type { IconProps } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface UploadPlaceholderProps {
  icon: React.ComponentType<IconProps>;
  /** The emphasised half of the line, e.g. "Click to upload". */
  cta: string;
  /** The muted line under it, e.g. "SVG, PNG, JPG or GIF". */
  hint: string;
  className?: string;
}

/**
 * An upload dropzone, drawn as designed and inert.
 *
 * There is no upload endpoint and nowhere to put a file — no storage anywhere
 * in the repo — so this follows the rule set out in admin-topbar.tsx: a control
 * the design draws but nothing implements is rendered as drawn and made inert,
 * never left as a focusable dead end. Deliberately not an `<input type="file">`
 * at all, so there is nothing to accept a file that would then be dropped.
 *
 * `aria-hidden` rather than `disabled`, because there is no control here to
 * disable — it is a picture of one. Every caller pairs it with something that
 * does work (a URL field, or an initials fallback).
 */
export function UploadPlaceholder({ icon: Icon, cta, hint, className }: UploadPlaceholderProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white px-6 py-8",
        "opacity-60 select-none",
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-lg border border-gray-200 text-gray-600">
        <Icon className="size-5" />
      </span>
      <p className="text-sm text-gray-600">
        <span className="font-semibold text-secondary-600">{cta}</span> or drag and drop
      </p>
      <p className="text-xs text-gray-600">{hint}</p>
    </div>
  );
}
