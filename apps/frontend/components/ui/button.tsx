import Link from "next/link";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "brand" | "danger" | "ghost" | "link";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-primary-600 bg-primary-600 text-white shadow-xs hover:border-primary-700 hover:bg-primary-700",
  secondary: "border-gray-300 bg-white text-gray-700 shadow-xs hover:bg-gray-50",
  // Brand/Secondary/500 filled — the wizard's Skip and its success screen's
  // "Add lecture contents". Named after the token rather than its role because
  // `secondary` was taken years earlier by the white bordered button, and Figma
  // exposes this only as an unnamed property variant of "Buttons/Button".
  brand:
    "border-secondary-500 bg-secondary-500 text-white shadow-xs hover:border-secondary-600 hover:bg-secondary-600",
  // Destructive row actions — the wizard's remove-week, remove-item and
  // remove-objective glyphs. A variant rather than three copies of the same
  // border/text/hover triple.
  danger: "border-red-300 bg-white text-red-500 shadow-xs hover:bg-red-50",
  // Borderless row/card actions — the kebabs, edit and delete glyphs. Goes
  // through Button rather than a bare <button> so they keep the focus ring and
  // the disabled dimming every other control has.
  ghost: "border-transparent bg-transparent text-gray-400 hover:bg-gray-50 hover:text-gray-600",
  // A text action in the brand secondary — "View all", "Manage", "Auto-assign",
  // drawn as links but with no destination yet, so they are disabled buttons.
  // Underlines on hover like `TextLink`, rather than inheriting ghost's gray
  // fill the moment one is enabled.
  link: "border-transparent bg-transparent text-secondary-500 hover:underline",
};

/**
 * Three heights, all straight off Figma: `sm` 40px is the admin toolbar,
 * `md` 44px is the modal footer, `lg` 48px is the auth and onboarding CTA and
 * the default. The two icon sizes are both squares: `icon` is `sm` squared off
 * for a standalone glyph (the topbar bell, the pathway header's Edit), and
 * `icon-sm` is the 32px borderless glyph the design uses inside table rows and
 * card action bars, where a 40px hit area would push the row taller.
 *
 * As with the border note below, each height is explicit rather than derived
 * from padding.
 */
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm" | "inline";

const SIZES: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-sm leading-5",
  md: "h-11 px-[18px] text-base leading-6",
  lg: "h-12 px-5 text-base leading-6",
  icon: "size-10 text-sm leading-5",
  "icon-sm": "size-8 text-sm leading-5",
  // Text height, no padding: a `link` sitting on a 28px card-title row, where
  // the 40px `sm` box would make the row taller than drawn.
  inline: "h-auto px-0 text-sm leading-5",
};

export function buttonClasses({
  variant = "primary",
  size = "lg",
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    // The height is explicit rather than derived from padding: Figma draws
    // borders inside the box (48px tall including the 1px stroke) whereas CSS
    // adds them outside, so `py-3` + a 24px line-height would render 50px.
    "inline-flex items-center justify-center gap-2 rounded-lg border",
    // Every size is one fixed-height line, so a label that wraps spills out
    // of the box instead of growing it. Never wrap.
    "font-medium whitespace-nowrap",
    "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
    "disabled:pointer-events-none disabled:opacity-50",
    SIZES[size],
    VARIANTS[variant],
    className,
  );
}

export interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

/** Primary action button. Matches Figma "Buttons/Button" (node 1040:16). */
export function Button({
  variant,
  size,
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, className })}
      {...props}
    >
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends React.ComponentProps<typeof Link> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

/** A link styled as a button — used for Back and for the success-screen CTA. */
export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses({ variant, size, className })} {...props} />;
}
