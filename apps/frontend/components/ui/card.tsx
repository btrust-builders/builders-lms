import { cn } from "@/lib/utils";

/**
 * The white panel every admin section sits in — Figma's repeated
 * `border border-[#eaecf0] rounded-[12px] bg-white` frame on the dashboard and
 * users screens.
 *
 * Distinct from `SummaryCard`, which is a specific label/value read-back card
 * for the onboarding Confirm step. This is the empty container.
 */
export function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-gray-200 bg-white", className)} {...props} />;
}

export interface CardHeaderProps {
  title: React.ReactNode;
  /** Sits inline after the title — a count badge on most sections. */
  badge?: React.ReactNode;
  description?: React.ReactNode;
  /** Buttons or controls pinned to the right of the header row. */
  actions?: React.ReactNode;
  /** The rule the design draws under every card header. */
  divider?: boolean;
  className?: string;
}

/**
 * Title row with an optional inline badge, supporting line and right-aligned
 * actions. `items-start` rather than `items-center` because the User Directory
 * header has a second line under the title while its buttons stay top-aligned.
 */
export function CardHeader({
  title,
  badge,
  description,
  actions,
  divider = false,
  className,
}: CardHeaderProps) {
  const header = (
    <div className={cn("flex items-start justify-between gap-4", className)}>
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-medium text-gray-900">{title}</h2>
          {badge}
        </div>
        {description ? <p className="text-sm text-gray-500">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-3">{actions}</div> : null}
    </div>
  );

  if (!divider) return header;
  return (
    <div className="flex flex-col gap-4">
      {header}
      <hr className="border-gray-200" />
    </div>
  );
}
