"use client";

import { Suspense } from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { resetPassword } from "@/app/actions/auth";
import Link from "next/link";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [state, formAction, pending] = useActionState(resetPassword, null);

  if (!token) {
    return (
      <AuthLayout title="Reset Password" error="Invalid reset link.">
        <p>
          <Link href="/forgot-password">Request a new reset link</Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Reset Password" error={state?.error}>
      <form action={formAction}>
        <input type="hidden" name="token" value={token} />
        <FormField
          label="New Password"
          name="password"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
        />
        <FormField
          label="Confirm Password"
          name="confirmPassword"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
        />
        <button
          type="submit"
          disabled={pending}
          style={{ padding: "8px 24px" }}
        >
          {pending ? "Resetting..." : "Reset Password"}
        </button>
      </form>
      <p style={{ marginTop: 16 }}>
        <Link href="/login">Back to login</Link>
      </p>
    </AuthLayout>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}
