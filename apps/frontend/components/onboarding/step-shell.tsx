import { ButtonLink } from "@/components/ui/button";
import { FormActions, FormError } from "@/components/ui/form-actions";
import { ProgressSteps } from "@/components/ui/progress-steps";

export const TOTAL_STEPS = 3;

export interface StepShellProps {
  step: number;
  title: string;
  description?: string;
  backHref: string;
  submitLabel: string;
  pending?: boolean;
  error?: string | null;
  children: React.ReactNode;
}

/**
 * Common frame for the three wizard steps (Figma nodes 12489:71287 / 71405 /
 * 71092) — the same rhythm as AuthScreen, plus the stepper, and with a
 * bordered Back button rather than a text link.
 */
export function StepShell({
  step,
  title,
  description,
  backHref,
  submitLabel,
  pending,
  error,
  children,
}: StepShellProps) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <ProgressSteps current={step} total={TOTAL_STEPS} />
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-display-lg text-primary-700">{title}</h1>
          {description && <p className="text-base text-primary-500">{description}</p>}
        </div>
        <FormError error={error} />
        <div className="flex flex-col gap-4">{children}</div>
      </div>
      <FormActions
        leading={
          <ButtonLink href={backHref} variant="secondary">
            Back
          </ButtonLink>
        }
        submitLabel={submitLabel}
        pending={pending}
      />
    </div>
  );
}
