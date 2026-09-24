"use client";

import { useActionState } from "react";
import { NewPasswordFields } from "@/components/ui/new-password-fields";
import { StepShell } from "@/components/onboarding/step-shell";
import { useOnboarding, useStepGuard } from "@/components/onboarding/use-onboarding";
import { completeOnboarding } from "@/app/actions/onboarding";
import type { ActionState } from "@/lib/types/action-state";

/** Onboarding step 3 of 3 — Figma node 12489:71092. */
export default function OnboardingPasswordPage() {
  const { data } = useOnboarding();
  const ready = useStepGuard(["email", "fullName", "acceptedTerms"], "/onboarding/profile");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    completeOnboarding,
    null,
  );

  if (!ready) return null;

  return (
    <form action={formAction} noValidate>
      {/* The draft travels with the submit so the action can re-validate the
          whole thing server-side rather than trusting the earlier steps. */}
      <input type="hidden" name="email" value={data.email} />
      <input type="hidden" name="fullName" value={data.fullName} />
      <input type="hidden" name="pathway" value={data.pathway} />
      <input type="hidden" name="engagementMode" value={data.engagementMode} />
      <input type="hidden" name="country" value={data.country} />
      <input type="hidden" name="timezone" value={data.timezone} />
      <input type="hidden" name="githubHandle" value={data.githubHandle} />
      <input type="hidden" name="discordHandle" value={data.discordHandle} />
      <input type="hidden" name="acceptedTerms" value={data.acceptedTerms ? "on" : ""} />

      <StepShell
        step={3}
        title="Secure Your Account"
        description="Create a strong password to access your Btrust Builders dashboard"
        backHref="/onboarding/confirm"
        submitLabel="Create password"
        pending={pending}
        error={state?.error}
      >
        <NewPasswordFields fieldErrors={state?.fieldErrors} />
      </StepShell>
    </form>
  );
}
