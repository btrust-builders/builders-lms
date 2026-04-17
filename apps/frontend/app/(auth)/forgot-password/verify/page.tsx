"use client";

import { Suspense, useActionState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { verifyResetCode } from "@/app/actions/auth";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";

function VerifyForm() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [state, formAction, pending] = useActionState(verifyResetCode, null);

  if (!email) {
    return (
      <AuthLayout title="Verify Code" error="Missing email. Request a new code.">
        <p>
          <Link href="/forgot-password">Request a new code</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Verify Code" error={state?.error}>
      <p>
        We sent a 6-digit code to <strong>{email}</strong>. It expires in 30 minutes.
      </p>
      <form action={formAction}>
        <input type="hidden" name="email" value={email} />
        <FormField
          label="6-digit code"
          name="code"
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          autoComplete="one-time-code"
          required
        />
        <button type="submit" disabled={pending} style={{ padding: "8px 24px" }}>
          {pending ? "Verifying..." : "Verify Code"}
        </button>
      </form>
      <p style={{ marginTop: 16 }}>
        <Link href="/forgot-password">Request a new code</Link>
      </p>
    </AuthLayout>
  );
}

export default function VerifyResetCodePage() {
  return (
    <Suspense fallback={null}>
      <VerifyForm />
    </Suspense>
  );
}
