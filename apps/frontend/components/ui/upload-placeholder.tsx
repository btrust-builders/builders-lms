import type { IconProps } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface UploadDropzoneFaceProps extends Omit<React.ComponentProps<"div">, "children"> {
  icon: React.ComponentType<IconProps>;
  /** The emphasised half of the line, e.g. "Click to upload". */
  cta: string;
  /** The muted line under it, e.g. "PNG, JPG or GIF". */
  hint: string;
  /** Lets a real control point `aria-describedby` at the hint. */
  hintId?: string;
}

/**
 * The Figma dropzone's look and nothing else — shared by the inert
 * `UploadPlaceholder` below and the working cover picker
 * (components/admin/pathway/cover-upload.tsx), so the two cannot drift apart.
 */
export function UploadDropzoneFace({
  icon: Icon,
  cta,
  hint,
  hintId,
  className,
  ...props
}: UploadDropzoneFaceProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-2 rounded-xl border border-gray-200 bg-white px-6 py-8",
        className,
      )}
      {...props}
    >
      <span className="flex size-10 items-center justify-center rounded-lg border border-gray-200 text-gray-600">
        <Icon className="size-5" />
      </span>
      <p className="text-sm text-gray-600">
        <span className="font-semibold text-secondary-600">{cta}</span> or drag and drop
      </p>
      <p id={hintId} className="text-xs text-gray-600">
        {hint}
      </p>
    </div>
  );
}

export type UploadPlaceholderProps = Pick<UploadDropzoneFaceProps, "icon" | "cta" | "hint" | "className">;

/**
 * An upload dropzone, drawn as designed and inert.
 *
 * The content editor's media blocks have no upload endpoint — only pathway
 * covers do — so this follows the rule set out in admin-topbar.tsx: a control
 * the design draws but nothing implements is rendered as drawn and made inert,
 * never left as a focusable dead end. Deliberately not an `<input type="file">`
 * at all, so there is nothing to accept a file that would then be dropped.
 *
 * `aria-hidden` rather than `disabled`, because there is no control here to
 * disable — it is a picture of one. Every caller pairs it with something that
 * does work (a URL field).
 */
export function UploadPlaceholder({ icon, cta, hint, className }: UploadPlaceholderProps) {
  return (
    <UploadDropzoneFace
      aria-hidden="true"
      icon={icon}
      cta={cta}
      hint={hint}
      className={cn("opacity-60 select-none", className)}
    />
  );
}
