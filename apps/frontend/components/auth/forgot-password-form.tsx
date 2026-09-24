"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/auth/auth-screen";
import { Input } from "@/components/ui/input";
import type { ActionState, FormAction } from "@/lib/types/action-state";

export interface ForgotPasswordFormProps {
  /** `forgotPassword` bound to this flow's base path. */
  action: FormAction;
  defaultEmail?: string;
}

/**
 * Forgot Password? — Figma nodes 12489:70818 (student) and 70864 (admin).
 * The two frames are pixel-identical; the caller supplies an action already
 * bound to the right redirect target.
 */
export function ForgotPasswordForm({
  action,
  defaultEmail = "",
}: ForgotPasswordFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  return (
    <form action={formAction} noValidate>
      <AuthScreen
        title="Forgot Password?"
        description="A code will be sent to your email to help reset password"
        error={state?.error}
        backHref="/login"
        submitLabel="Reset password"
        pending={pending}
      >
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          defaultValue={defaultEmail}
          error={state?.fieldErrors?.email?.[0]}
        />
      </AuthScreen>
    </form>
  );
}
