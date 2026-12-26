"use client";

import { useRouter } from "next/navigation";
import { ArrowRight } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { WizardFooter, WizardShell } from "@/components/ui/wizard/wizard-shell";
import { useSessionDraft } from "@/components/faculty/sessions/wizard/use-session-draft";
import {
  SESSION_STEPS,
  SESSION_WIZARD_BASE,
  STEP_COMPLETE,
  stepHref,
  type SessionStepKey,
} from "@/components/faculty/sessions/wizard/wizard-steps";
import { sessionsHref } from "@/lib/live-session-display";
import { resetDraft } from "@/lib/session-draft-store";

/**
 * The frame of every Schedule Live Session step — Figma 13728:174368: the
 * shared wizard card with this wizard's title and five steps, and the action
 * row every step draws the same way, worked out from `current`:
 *
 * - Cancel (red) abandons the draft and returns to Live Sessions;
 * - Back goes to the previous step, or to Live Sessions from the first;
 * - Next goes to the following step, disabled until the next step's guard
 *   would let it in — so a step never moves on with something the next one
 *   would bounce back.
 *
 * Review has no Next: it passes its Save & Publish as `publish`. The success
 * screen (`allComplete`) has no action row.
 */
export function SessionWizardShell({
  current,
  allComplete,
  publish,
  children,
}: {
  current: SessionStepKey;
  allComplete?: boolean;
  publish?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <WizardShell
      title="Schedule Live Session"
      label="Schedule live session progress"
      steps={SESSION_STEPS}
      base={SESSION_WIZARD_BASE}
      current={current}
      allComplete={allComplete}
      footer={allComplete ? undefined : <Footer current={current} publish={publish} />}
    >
      {children}
    </WizardShell>
  );
}

function Footer({ current, publish }: { current: SessionStepKey; publish?: React.ReactNode }) {
  const router = useRouter();
  const draft = useSessionDraft();
  const index = SESSION_STEPS.findIndex((step) => step.key === current);
  const back = SESSION_STEPS[index - 1]?.key;
  const next = SESSION_STEPS[index + 1]?.key;

  return (
    <WizardFooter
      cancel={
        <Button
          variant="danger"
          size="md"
          onClick={() => {
            resetDraft();
            router.push(sessionsHref());
          }}
        >
          Cancel
        </Button>
      }
    >
      <ButtonLink variant="secondary" size="md" href={back ? stepHref(back) : sessionsHref()}>
        Back
      </ButtonLink>
      {next && (
        <Button size="md" disabled={!STEP_COMPLETE[next](draft)} onClick={() => router.push(stepHref(next))}>
          Next
          <ArrowRight className="size-5" />
        </Button>
      )}
      {publish}
    </WizardFooter>
  );
}
