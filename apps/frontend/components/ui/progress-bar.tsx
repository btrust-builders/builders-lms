import { cn } from "@/lib/utils";

export interface ProgressBarProps {
  /** 0-100. */
  value: number;
  label: string;
  /** The track. */
  className?: string;
  /**
   * The fill. Separate from `className` because the two are different boxes:
   * the cohort card recolours the bar amber at capacity while leaving the
   * track alone.
   */
  barClassName?: string;
}

/**
 * The 8px track used by the dashboard's pathway distribution and by the
 * Learners tab's per-learner progress column (Figma 12489:71664, 12489:90216).
 */
export function ProgressBar({ value, label, className, barClassName }: ProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 w-full overflow-hidden rounded bg-gray-100", className)}
    >
      <div
        className={cn("h-full rounded bg-secondary-500", barClassName)}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}
