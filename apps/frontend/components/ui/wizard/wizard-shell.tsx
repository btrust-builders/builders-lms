import { Card, CardHeader } from "@/components/ui/card";
import { WizardStepper, type WizardStep } from "@/components/ui/wizard/wizard-stepper";

export interface WizardShellProps {
  /** The page heading — "Create Pathway", "Schedule Live Session". */
  title: string;
  steps: readonly WizardStep[];
  /** The wizard's route; each step is a page under it. */
  base: string;
  current: string;
  allComplete?: boolean;
  /** The rail's links are disabled — while the wizard is saving. */
  locked?: boolean;
  /** The stepper's accessible name. */
  label: string;
  /** The Cancel / Back / Next row. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The frame every wizard step shares — Figma 12489:81826 (Create Pathway) and
 * 13728:174368 (Schedule Live Session), which draw it identically.
 *
 * A 1111px card split by a rule at 235px: the step rail on the left, a 647px
 * form column on the right. The column is a fixed width rather than the card's
 * full width because that is what the design draws — the footer buttons stop
 * well short of the card's right edge on every frame.
 *
 * The app shells render no `<h1>` when given a back link, so the page heading
 * belongs here.
 */
export function WizardShell({
  title,
  steps,
  base,
  current,
  allComplete,
  locked,
  label,
  footer,
  children,
}: WizardShellProps) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-display-xs text-gray-900">{title}</h1>

      <Card className="flex border-gray-100">
        <div className="w-[235px] shrink-0 border-r border-gray-200 px-6 py-8">
          <WizardStepper
            steps={steps}
            base={base}
            current={current}
            allComplete={allComplete}
            locked={locked}
            label={label}
          />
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
  /** Buttons pinned to the right of the heading — "Add week", "Add", a toggle. */
  actions?: React.ReactNode;
  children?: React.ReactNode;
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
 * A step's action row: `cancel` on the left (each wizard brings its own,
 * wired to its own draft), the Back / Next buttons right-aligned.
 */
export function WizardFooter({
  cancel,
  children,
}: {
  cancel?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      {cancel}
      <div className="ml-auto flex items-center gap-3">{children}</div>
    </>
  );
}
