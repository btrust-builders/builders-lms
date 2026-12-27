import Link from "next/link";
import { Check } from "@/components/icons";
import { cn } from "@/lib/utils";

/** One step of a wizard: its key (its page under `base`) and its label. */
export interface WizardStep {
  key: string;
  label: string;
}

export interface WizardStepperProps {
  steps: readonly WizardStep[];
  /** The wizard's route; step `key` is at `${base}/${key}`. */
  base: string;
  current: string;
  /** The success screen shows every step ticked and none of them current. */
  allComplete?: boolean;
  /** No step is a link — while the wizard is saving. */
  locked?: boolean;
  /** The `<nav>`'s accessible name — "Create pathway progress". */
  label: string;
}

/**
 * A wizard's left rail — Figma 12489:81827 (Create Pathway) and 13728:174368
 * (Schedule Live Session) draw the same one.
 *
 * A `<nav><ol>` of links with `aria-current="step"`, not a `role="progressbar"`
 * like `components/ui/progress-steps.tsx`. That one is a bar chart of progress;
 * this one is navigation, and a completed step is a real destination — the
 * draft survives going back, so there is no reason to make people walk forward
 * through it again.
 */
export function WizardStepper({
  steps,
  base,
  current,
  allComplete = false,
  locked = false,
  label,
}: WizardStepperProps) {
  const currentIndex = steps.findIndex((step) => step.key === current);

  return (
    <nav aria-label={label}>
      <ol className="flex flex-col">
        {steps.map((step, index) => {
          const done = allComplete || index < currentIndex;
          const active = !allComplete && index === currentIndex;
          // Every earlier step is satisfied by construction — the guards
          // compose — so "before the current one" is exactly "navigable".
          const navigable = !allComplete && !locked && index < currentIndex;
          const last = index === steps.length - 1;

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

          const text = (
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
                    href={`${base}/${step.key}`}
                    className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500 hover:underline"
                  >
                    {text}
                  </Link>
                ) : (
                  <span aria-current={active ? "step" : undefined}>{text}</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
