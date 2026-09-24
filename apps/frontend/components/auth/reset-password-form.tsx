"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/auth/auth-screen";
import { NewPasswordFields } from "@/components/ui/new-password-fields";
import type { ActionState, FormAction } from "@/lib/types/action-state";

export interface ResetPasswordFormProps {
  /** `resetPassword` (reset flow) or `activateAccount` (invite activation). */
  action: FormAction;
  email: string;
  code: string;
  title: string;
  description?: string;
  submitLabel: string;
  /** Activation has a lone button, so it opts out of the back link. */
  showBackLink?: boolean;
}

/**
 * Set New Password — Figma nodes 12489:70998 and 71045 — and the admin
 * "Set Your Password" screen, node 12489:71132, which is the same form with
 * different copy and no back link.
 */
export function ResetPasswordForm({
  action,
  email,
  code,
  title,
  description,
  submitLabel,
  showBackLink = true,
}: ResetPasswordFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  return (
    <form action={formAction} noValidate>
      <input type="hidden" name="email" value={email} />
      <input type="hidden" name="code" value={code} />
      <AuthScreen
        title={title}
        description={description}
        error={state?.error}
        backHref={showBackLink ? "/login" : undefined}
        submitLabel={submitLabel}
        pending={pending}
      >
        <NewPasswordFields fieldErrors={state?.fieldErrors} />
      </AuthScreen>
    </form>
  );
}
