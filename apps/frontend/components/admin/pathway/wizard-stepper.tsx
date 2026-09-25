import Link from "next/link";
import { Check } from "@/components/icons";
import {
  WIZARD_STEPS,
  stepHref,
  type WizardStepKey,
} from "@/components/admin/pathway/wizard-steps";
import { cn } from "@/lib/utils";

export interface WizardStepperProps {
  current: WizardStepKey;
  /** The success screen shows every step ticked and none of them current. */
  allComplete?: boolean;
}

/**
 * The wizard's left rail — Figma 12489:81827.
 *
 * A `<nav><ol>` of links with `aria-current="step"`, not a `role="progressbar"`
 * like `components/ui/progress-steps.tsx`. That one is a bar chart of progress;
 * this one is navigation, and a completed step is a real destination — the
 * draft survives going back, so there is no reason to make people walk forward
 * through it again.
 *
 * It lives here rather than in components/ui because it knows this wizard's
 * four steps. Promote it when a second wizard wants one.
 */
export function WizardStepper({ current, allComplete = false }: WizardStepperProps) {
  const currentIndex = WIZARD_STEPS.findIndex((step) => step.key === current);

  return (
    <nav aria-label="Create pathway progress">
      <ol className="flex flex-col">
        {WIZARD_STEPS.map((step, index) => {
          const done = allComplete || index < currentIndex;
          const active = !allComplete && index === currentIndex;
          // Every earlier step is satisfied by construction — the guards
          // compose — so "before the current one" is exactly "navigable".
          const navigable = !allComplete && index < currentIndex;
          const last = index === WIZARD_STEPS.length - 1;

          const marker = (
            <span className="flex flex-col items-center gap-1 self-stretch pb-1">
              <span
                aria-hidden="true"
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px]",
                  done && "border-secondary-500 text-secondary-500",
                  active && "border-secondary-500 bg-secondary-25 ring-4 ring-secondary-100",
                  !done && !active && "border-gray-200 bg-white",
                )}
              >
                {done ? (
                  <Check className="size-4" />
                ) : (
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      active ? "bg-secondary-500" : "bg-gray-200",
                    )}
                  />
                )}
              </span>
              {/* The rail between markers; the last step has nothing to join to. */}
              {!last && <span className="w-0.5 flex-1 rounded-sm bg-gray-200" />}
            </span>
          );

          const label = (
            <span
              className={cn(
                "text-sm",
                active ? "font-semibold text-secondary-700" : "font-medium text-gray-500",
                done && "text-gray-700",
              )}
            >
              {step.label}
            </span>
          );

          return (
            <li key={step.key} className="flex gap-3">
              {marker}
              <span className="flex flex-1 flex-col items-start pt-0.5 pb-6">
                {navigable ? (
                  <Link
                    href={stepHref(step.key)}
                    className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500 hover:underline"
                  >
                    {label}
                  </Link>
                ) : (
                  <span aria-current={active ? "step" : undefined}>{label}</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
