"use client";

import { useActionState } from "react";
import { forgotPassword } from "@/app/actions/auth";
import Link from "next/link";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";

export default function ForgotPasswordPage() {
  const [state, formAction, pending] = useActionState(forgotPassword, null);

  return (
    <AuthLayout title="Forgot Password" error={state?.error}>
      <p>Enter your email and we&apos;ll send you a 6-digit code.</p>
      <form action={formAction}>
        <FormField label="Email" name="email" type="email" autoComplete="email" required />
        <button type="submit" disabled={pending} style={{ padding: "8px 24px" }}>
          {pending ? "Sending..." : "Send Code"}
        </button>
      </form>
      <p style={{ marginTop: 16 }}>
        <Link href="/login">Back to login</Link>
      </p>
    </AuthLayout>
  );
}
