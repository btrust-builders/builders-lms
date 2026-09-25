import { WizardCancelButton } from "@/components/admin/pathway/wizard-cancel-button";
import { WizardStepper } from "@/components/admin/pathway/wizard-stepper";
import type { WizardStepKey } from "@/components/admin/pathway/wizard-steps";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";

export interface WizardShellProps {
  current: WizardStepKey;
  allComplete?: boolean;
  /** The Cancel / Skip / Next row. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The frame every Create Pathway step shares — Figma 12489:81826.
 *
 * A 1111px card split by a rule at 235px: the step rail on the left, a 647px
 * form column on the right. The column is a fixed width rather than the card's
 * full width because that is what the design draws — the footer buttons stop
 * well short of the card's right edge on every frame.
 *
 * `AdminShell` renders no `<h1>` when it is given a back link, so the page
 * heading belongs here. The pathway detail page does the same through
 * `PathwayHeader`.
 */
export function WizardShell({ current, allComplete, footer, children }: WizardShellProps) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-display-xs text-gray-900">Create Pathway</h1>

      <Card className="flex border-gray-100">
        <div className="w-[235px] shrink-0 border-r border-gray-200 px-6 py-8">
          <WizardStepper current={current} allComplete={allComplete} />
        </div>

        <div className="min-w-0 flex-1 py-8 pr-8 pl-10">
          <div className="flex w-[647px] max-w-full flex-col gap-12">
            <div className="flex flex-col gap-6">{children}</div>
            {footer && <div className="flex items-center gap-3">{footer}</div>}
          </div>
        </div>
      </Card>
    </div>
  );
}

export interface WizardSectionProps {
  title: string;
  description?: React.ReactNode;
  /** Buttons pinned to the right of the heading — "Add week", "Add more". */
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * One titled block of a step. Every frame draws the same rhythm: an 18px
 * heading over a 14px sentence, a rule, then the fields.
 */
export function WizardSection({ title, description, actions, children }: WizardSectionProps) {
  return (
    <section className="flex flex-col gap-4">
      <CardHeader title={title} description={description} actions={actions} divider />
      {children}
    </section>
  );
}

/**
 * The step's action row: the forward buttons right-aligned, and — on every step
 * but the first — a Cancel that abandons the draft and returns to the index.
 *
 * Cancel is rendered here rather than passed in because all three call sites
 * wanted the identical button wired to the identical action; a `cancel` slot
 * just meant writing it out three times.
 */
export function WizardFooter({
  cancel = false,
  children,
}: {
  cancel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      {cancel && <WizardCancelButton />}
      <div className="ml-auto flex items-center gap-3">{children}</div>
    </>
  );
}

/**
 * The "W.01 · Week Title · 3 items" line, which the Curriculum, Lectures and
 * Review steps all draw identically. `count` is omitted on Curriculum, where
 * lectures have not been added yet.
 */
export function WeekSummary({
  label,
  title,
  count,
  titleClassName = "text-base",
}: {
  label: string;
  title: string;
  count?: number;
  titleClassName?: string;
}) {
  return (
    <>
      <Badge>{label}</Badge>
      <span className={`truncate font-semibold text-gray-900 ${titleClassName}`}>
        {title || "Week Title"}
      </span>
      {count !== undefined && (
        <Badge tone="gray">
          {count} {count === 1 ? "item" : "items"}
        </Badge>
      )}
    </>
  );
}
