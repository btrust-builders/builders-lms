"use client";

import { useActionState } from "react";
import { AuthScreen } from "@/components/auth/auth-screen";
import { formatCountdown, useCountdown } from "@/components/auth/use-countdown";
import { OtpInput } from "@/components/ui/otp-input";
import type { ActionState, FormAction } from "@/lib/types/action-state";

/**
 * How long the resend link stays disabled. Purely a courtesy to the user —
 * the backend has no rate limiting, so nothing stops a direct POST to
 * /auth/forgot-password.
 */
const RESEND_COOLDOWN_SECONDS = 60;

export interface VerifyCodeFormProps {
  action: FormAction;
  /** `resendResetCode` — returns a state rather than redirecting, so the
      countdown survives a resend. */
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
export function VerifyCodeForm({ action, resendAction, email }: VerifyCodeFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  // Arriving here means a code was just sent, so the link starts on cooldown.
  const { remaining, restart, done } = useCountdown(RESEND_COOLDOWN_SECONDS);

  const [resendState, resendFormAction, resending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await resendAction(prev, formData);
      // Re-arm only when the send actually worked — otherwise a failed resend
      // would lock the user out for a minute after an error they can see.
      if (!next) restart();
      return next;
    },
    null,
  );

  const resendLabel = resending
    ? "Sending…"
    : done
      ? "Click to resend"
      : `Resend in ${formatCountdown(remaining)}`;

  return (
    <>
      {/* A sibling form, targeted by the resend button below via its `form`
          attribute — forms cannot be nested. */}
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
              disabled={!done || resending}
              className="font-semibold text-secondary-500 underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500 disabled:no-underline disabled:opacity-60"
            >
              {resendLabel}
            </button>
            {/* One announcement when the link re-arms. `aria-live` on the
                button itself would read the countdown out every second. */}
            <span className="sr-only" aria-live="polite">
              {done ? "You can resend the code now." : ""}
            </span>
          </p>
        </AuthScreen>
      </form>
    </>
  );
}
