import type { IconProps } from "@/components/icons";

/** The design draws two widths and only two. */
export type ModalWidth = "sm" | "lg";

export interface ModalPanelProps {
  /** Id of the heading, matching the Dialog's `labelledBy`. */
  titleId: string;
  icon: React.ComponentType<IconProps>;
  title: string;
  description?: string;
  /** 458 for every form modal; 780 for Schedule Event. */
  width?: ModalWidth;
  /** The right-aligned row at the bottom. */
  footer: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * The chrome every admin modal shares: the panel, the 48px featured disc, the
 * title block, the rules and the footer row.
 *
 * Extracted from `ModalShell` when the Event view modal needed the same chrome
 * with a single Close button. Giving `ModalShell` an optional `submitLabel`
 * would have left a shell whose props are half-ignored on one call site, which
 * is lesson 47 written in advance — so the footer became a slot and
 * `ModalShell` became the thin wrapper that fills it with Cancel + Submit.
 * `ModalShellProps` did not change, so every existing mount compiles untouched.
 *
 * The width is a two-value union rather than an open `className`: an open one
 * invites a third and fourth width, which is how a modal system drifts, and a
 * union makes the closed set a compile-time fact. It is applied with a ternary
 * rather than two merged classes so exactly one width class is ever emitted.
 */
export function ModalPanel({
  titleId,
  icon: Icon,
  title,
  description,
  width = "sm",
  footer,
  children,
}: ModalPanelProps) {
  return (
    <div
      className={`flex ${
        width === "lg" ? "w-[780px]" : "w-[458px]"
      } max-w-full flex-col gap-8 rounded-xl bg-white p-6 shadow-xl`}
    >
      <div className="flex flex-col gap-5">
        {/* Figma draws this as a 48px disc with an 8px ring; `border-8`
            reproduces the ring without a second element. */}
        <span className="flex size-12 items-center justify-center rounded-full border-8 border-secondary-25 bg-secondary-50 text-secondary-600">
          <Icon className="size-6" />
        </span>
        <div className="flex flex-col gap-2">
          <h2 id={titleId} className="text-xl font-semibold text-gray-900">
            {title}
          </h2>
          {description ? <p className="text-sm text-gray-600">{description}</p> : null}
        </div>

        {/* One rule when there are no fields — two of them 0px apart would
            draw as a 2px double line across a confirmation panel. */}
        <hr className="border-gray-200" />
        {children ? (
          <>
            <div className="flex flex-col gap-4">{children}</div>
            <hr className="border-gray-200" />
          </>
        ) : null}
      </div>

      <div className="flex justify-end gap-3">{footer}</div>
    </div>
  );
}
