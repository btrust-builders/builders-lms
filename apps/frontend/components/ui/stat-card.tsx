import { InfoCircle, TrendDown01, TrendUp01, type IconProps } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * The two metric tiles on the admin screens, both Figma "Metric item Btrust":
 *
 * - `StatCard` is Card 2 (12489:71766) — the 266x148 KPI tile with a 40px
 *   tinted icon on the right, a 30px figure, a trend delta and a caption.
 * - `AlertCard` is Card 3 (12489:71771) — the 360x110 tile whose 28px icon
 *   leads the heading instead, with the caption inline beside the figure.
 *
 * They share a palette and a border but not a layout, so they are two exports
 * over one set of tints rather than one component with a `layout` prop.
 *
 * `FigureCard` is the third: the same card with no icon at all, used by the
 * pathway header's four figures and the cohort detail's five. It is here rather
 * than beside either caller because it is the same tile drawn twice, and the
 * reason it is a separate export rather than `icon?: never` on `StatCard` is the
 * paragraph above — an optional icon would put a layout branch in both.
 */
export type StatTone = "blue" | "green" | "teal" | "red" | "yellow" | "primary";

/** Icon chip fills. The design tints the chip, never the card. */
export const TONES: Record<StatTone, string> = {
  blue: "bg-secondary-25 text-secondary-500",
  green: "bg-green-50 text-green-600",
  teal: "bg-accent-25 text-accent-500",
  red: "bg-red-50 text-red-500",
  yellow: "bg-yellow-50 text-yellow-500",
  // Brand/Primary/500 on /25 — the faculty "View Cohort Analytics" link.
  // Named for the ramp, as `BadgeTone` names the same tint.
  primary: "bg-primary-25 text-primary-500",
};

/**
 * The tinted circle every metric tile and quick link draws its glyph in: 40px
 * by default, 28px on `AlertCard`.
 */
export function IconChip({
  icon: Icon,
  tone,
  className,
}: {
  icon: React.ComponentType<IconProps>;
  tone: StatTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        TONES[tone],
        className,
      )}
    >
      <Icon />
    </span>
  );
}

/** The 30px figure's colour, shared by `StatCard` and `FigureCard`. */
const VALUE_TONES = {
  default: "text-gray-900",
  /** The faculty "Submissions Pending Review" figure, Yellow/600. */
  warning: "text-yellow-600",
  /** Suspended Learners. */
  danger: "text-red-500",
};
export type ValueTone = keyof typeof VALUE_TONES;

export interface StatCardProps {
  label: string;
  value: string;
  /**
   * e.g. `+326` or `-4 pts`. `direction` picks the arrow and the colour;
   * omitting it renders the text alone, as on the users screen's
   * "1,525 out of 1,700", which reads as context rather than as movement.
   */
  change?: { value: string; direction?: "up" | "down" };
  caption?: string;
  icon: React.ComponentType<IconProps>;
  tone?: StatTone;
  valueTone?: ValueTone;
}

export function StatCard({
  label,
  value,
  change,
  caption,
  icon,
  tone = "blue",
  valueTone = "default",
}: StatCardProps) {
  const down = change?.direction === "down";
  const Trend = down ? TrendDown01 : TrendUp01;
  return (
    <Card className="flex flex-col gap-4 border-gray-100 p-4">
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-sm text-gray-900">{label}</p>
        <IconChip icon={icon} tone={tone} />
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-end gap-3">
          <p className={cn("font-display text-display-sm", VALUE_TONES[valueTone])}>{value}</p>
          {change ? (
            // pb-[3px] in the design — the delta sits on the figure's baseline,
            // not on the bottom of its line box.
            <span className="flex items-center gap-1 pb-[3px]">
              {change.direction ? (
                <Trend className={down ? "text-red-500" : "text-green-600"} />
              ) : null}
              <span className={cn("text-xs font-medium", down ? "text-red-700" : "text-green-700")}>
                {change.value}
              </span>
            </span>
          ) : null}
        </div>
        {caption ? <p className="text-xs text-gray-400">{caption}</p> : null}
      </div>
    </Card>
  );
}

export interface AlertCardProps {
  label: string;
  value: string;
  caption?: string;
  icon: React.ComponentType<IconProps>;
  tone?: StatTone;
}

export function AlertCard({ label, value, caption, icon, tone = "red" }: AlertCardProps) {
  return (
    <Card className="flex flex-col gap-3 border-gray-100 p-4">
      <div className="flex items-center gap-2">
        <IconChip icon={icon} tone={tone} className="size-7" />
        <p className="text-sm whitespace-nowrap text-gray-900">{label}</p>
        {/* Figma strokes this one Brand/Primary/50 rather than a gray. */}
        <InfoCircle className="shrink-0 text-primary-50" />
      </div>
      <div className="flex items-baseline gap-2">
        <p className="font-display text-display-sm text-gray-900">{value}</p>
        {caption ? <p className="min-w-0 flex-1 text-xs text-gray-400">{caption}</p> : null}
      </div>
    </Card>
  );
}

export interface FigureCardProps {
  label: string;
  value: string;
  /** "out of 40", "learners at risk". */
  caption?: string;
  /** The cohort's "learners at risk" caption is red. */
  captionTone?: "muted" | "danger";
  /** Suspended Learners draws the figure itself red. */
  valueTone?: ValueTone;
}

/**
 * A label over a figure, no icon — Figma 12489:80605 (pathway) and 12489:90473
 * (cohort). Unstyled beyond the card because the two callers differ only in how
 * many sit in a row.
 */
export function FigureCard({
  label,
  value,
  caption,
  captionTone = "muted",
  valueTone = "default",
}: FigureCardProps) {
  return (
    <Card className="flex flex-col gap-1 border-gray-100 p-4">
      <p className="text-sm text-gray-900">{label}</p>
      <p className={cn("font-display text-display-sm", VALUE_TONES[valueTone])}>{value}</p>
      {caption ? (
        <p className={cn("text-xs", captionTone === "danger" ? "text-red-500" : "text-gray-400")}>
          {caption}
        </p>
      ) : null}
    </Card>
  );
}
