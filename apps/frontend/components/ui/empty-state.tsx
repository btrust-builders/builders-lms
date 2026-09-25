import type { IconProps } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  /** The muted line, e.g. "No Breakout Group Created". */
  message: string;
  icon: React.ComponentType<IconProps>;
  /** The single call to action the design draws under the message. */
  action?: React.ReactNode;
  className?: string;
}

/**
 * The "nothing here yet" block — four of them on the Live Cohort Overview alone
 * (Figma 12489:81233: no breakout groups, no external links, no faculty, no
 * live sessions).
 *
 * The design puts a faint concentric-circle illustration behind the icon; that
 * is reproduced with rings rather than shipping an asset for decoration.
 */
export function EmptyState({ message, icon: Icon, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-4 py-8 text-center", className)}>
      <span
        aria-hidden="true"
        className="flex size-20 items-center justify-center rounded-full bg-gray-50 ring-8 ring-gray-50/60"
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-400">
          <Icon />
        </span>
      </span>
      <p className="text-sm text-gray-500">{message}</p>
      {action}
    </div>
  );
}
