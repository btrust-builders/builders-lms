import Link from "next/link";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "border-primary-600 bg-primary-600 text-white shadow-xs hover:border-primary-700 hover:bg-primary-700",
  secondary: "border-gray-300 bg-white text-gray-700 shadow-xs hover:bg-gray-50",
};

export function buttonClasses({
  variant = "primary",
  className,
}: {
  variant?: ButtonVariant;
  className?: string;
} = {}) {
  return cn(
    // The height is explicit rather than derived from padding: Figma draws
    // borders inside the box (48px tall including the 1px stroke) whereas CSS
    // adds them outside, so `py-3` + a 24px line-height would render 50px.
    "inline-flex h-12 items-center justify-center gap-2 rounded-lg border px-5",
    "text-base font-medium leading-6",
    "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
    "disabled:pointer-events-none disabled:opacity-50",
    VARIANTS[variant],
    className,
  );
}

export interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: ButtonVariant;
  loading?: boolean;
}

/** Primary action button. Matches Figma "Buttons/Button" (node 1040:16). */
export function Button({
  variant,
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
      className={buttonClasses({ variant, className })}
      {...props}
    >
      {children}
    </button>
  );
}

export interface ButtonLinkProps extends React.ComponentProps<typeof Link> {
  variant?: ButtonVariant;
}

/** A link styled as a button — used for Back and for the success-screen CTA. */
export function ButtonLink({ variant, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses({ variant, className })} {...props} />;
}
