import { cn } from "@/lib/utils";

/**
 * Pill label — Figma "Badge" (`_Badge base`, 1046:4174 and its colour variants).
 *
 * One component covers every pill on the admin screens: sidebar counts and
 * `Upcoming` markers, the topbar's attention notice, section counts like
 * "1,723 users", notice types, and the role and status cells in the users
 * table. They differ only by palette and by whether a leading dot is shown.
 *
 * The dot is a styled span rather than the 8px circle Figma exports as an SVG.
 * It is a filled circle with no detail to lose, and as a span it takes its
 * colour from the variant instead of needing one asset per colour.
 */
export type BadgeTone =
  | "gray"
  | "green"
  | "red"
  | "yellow"
  | "blue"
  | "teal"
  | "purple"
  | "primary"
  | "dark";

const TONES: Record<BadgeTone, { pill: string; dot: string }> = {
  gray: { pill: "bg-gray-100 text-gray-700", dot: "bg-gray-500" },
  green: { pill: "bg-green-50 text-green-700", dot: "bg-green-500" },
  red: { pill: "bg-red-50 text-red-700", dot: "bg-red-500" },
  yellow: { pill: "bg-yellow-50 text-yellow-700", dot: "bg-yellow-500" },
  blue: { pill: "bg-secondary-25 text-secondary-500", dot: "bg-secondary-500" },
  teal: { pill: "bg-accent-25 text-accent-700", dot: "bg-accent-500" },
  purple: { pill: "bg-purple-50 text-purple-700", dot: "bg-purple-700" },
  primary: { pill: "bg-primary-25 text-primary-700", dot: "bg-primary-600" },
  // The sidebar sits on #171717, so its badges invert: a dark fill with a
  // bright label rather than a tint with a dark label.
  dark: { pill: "bg-green-950 text-green-400", dot: "bg-green-400" },
};

export interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  /** Leading status dot, as on the topbar notice and the notice-type pills. */
  dot?: boolean;
  className?: string;
}

export function Badge({ children, tone = "gray", dot = false, className }: BadgeProps) {
  const { pill, dot: dotColor } = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-2xl py-0.5 text-xs font-medium whitespace-nowrap",
        // Figma insets the left edge by 6px when a dot is present so the dot,
        // not the text, sits on the optical margin.
        dot ? "pr-2 pl-1.5" : "px-2",
        pill,
        className,
      )}
    >
      {dot ? <span className={cn("size-2 shrink-0 rounded-full", dotColor)} /> : null}
      {children}
    </span>
  );
}
