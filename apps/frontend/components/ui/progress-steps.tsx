import { cn } from "@/lib/utils";

export interface ProgressStepsProps {
  current: number;
  total: number;
  className?: string;
}

/**
 * "STEP n OF m" eyebrow plus the segmented bar, per Figma: a 20px label, an
 * 8px gap, then `total` 6px bars sharing the 576px column with 2px gutters.
 */
export function ProgressSteps({ current, total, className }: ProgressStepsProps) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="text-sm font-medium uppercase text-gray-600">
        Step {current} of {total}
      </p>
      <div
        role="progressbar"
        aria-valuenow={current}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-label={`Step ${current} of ${total}`}
        className="flex gap-0.5"
      >
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < current ? "bg-secondary-500" : "bg-gray-200",
            )}
          />
        ))}
      </div>
    </div>
  );
}
