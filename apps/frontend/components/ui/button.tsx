import Link from "next/link";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-primary-600 bg-primary-600 text-white shadow-xs hover:border-primary-700 hover:bg-primary-700",
  secondary: "border-gray-300 bg-white text-gray-700 shadow-xs hover:bg-gray-50",
};

/**
 * Three heights, all straight off Figma: `sm` 40px is the admin toolbar,
 * `md` 44px is the modal footer, `lg` 48px is the auth and onboarding CTA and
 * the default. `icon` is `sm` squared off for a single glyph, as in the
 * topbar's notification bell.
 *
 * As with the border note below, each height is explicit rather than derived
 * from padding.
 */
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const SIZES: Record<ButtonSize, string> = {
  sm: "h-10 px-4 text-sm leading-5",
  md: "h-11 px-[18px] text-base leading-6",
  lg: "h-12 px-5 text-base leading-6",
  icon: "size-10 text-sm leading-5",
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
    "font-medium",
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
