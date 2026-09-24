"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/auth/auth-screen";
import { OtpInput } from "@/components/ui/otp-input";
import type { ActionState, FormAction } from "@/lib/types/action-state";

export interface VerifyCodeFormProps {
  /** `verifyResetCode` bound to this flow's base path. */
  action: FormAction;
  /** `forgotPassword` bound to the same base path, for the resend link. */
  resendAction: FormAction;
  email: string;
}

/**
 * Password Reset code entry — Figma nodes 12489:70910 (student) and 70954
 * (admin), identical frames.
 *
 * The design's copy reads "Didnt recieve the email?"; the two typos are fixed
 * here.
 */
export function VerifyCodeForm({
  action,
  resendAction,
  email,
}: VerifyCodeFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);
  const [resendState, resendFormAction, resending] = useActionState<ActionState, FormData>(
    resendAction,
    null,
  );

  return (
    <>
      {/* A sibling form, targeted by the resend button below via its `form`
          attribute — forms cannot be nested. It re-posts /auth/forgot-password
          and redirects back to this same screen. */}
      <form id="resend-code" action={resendFormAction}>
        <input type="hidden" name="email" value={email} />
      </form>

      <form action={formAction} noValidate>
        <input type="hidden" name="email" value={email} />
        <AuthScreen
          title="Password Reset"
          description={
            <>
              We sent a code to <strong className="font-semibold">{email}</strong>
            </>
          }
          error={state?.error ?? resendState?.error}
          backHref="/login"
          submitLabel="Continue"
          pending={pending}
        >
          <OtpInput name="code" autoFocus error={Boolean(state?.error)} />
          <p className="text-base text-gray-500">
            Didn&apos;t receive the email?{" "}
            <button
              type="submit"
              form="resend-code"
              disabled={resending}
              className="font-semibold text-secondary-500 underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500 disabled:opacity-50"
            >
              {resending ? "Sending…" : "Click to resend"}
            </button>
          </p>
        </AuthScreen>
      </form>
    </>
  );
}
