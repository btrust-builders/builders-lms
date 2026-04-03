"use client";

import { useActionState } from "react";
import { signup } from "@/app/actions/auth";
import Link from "next/link";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";
import { SocialLoginButtons } from "@/components/ui/social-login-buttons";

export default function RegisterPage() {
  const [state, formAction, pending] = useActionState(signup, null);

  return (
    <AuthLayout title="Sign Up" error={state?.error}>
      <SocialLoginButtons />
      <form action={formAction}>
        <FormField label="Name" name="name" required />
        <FormField label="Email" name="email" type="email" required />
        <FormField
          label="Password"
          name="password"
          type="password"
          required
          minLength={5}
        />
        <FormField
          label="Confirm Password"
          name="confirmPassword"
          type="password"
          required
          minLength={5}
        />
        <button
          type="submit"
          disabled={pending}
          style={{ padding: "8px 24px" }}
        >
          {pending ? "Creating account..." : "Sign Up"}
        </button>
      </form>
      <p style={{ marginTop: 16 }}>
        Already have an account? <Link href="/login">Login</Link>
      </p>
    </AuthLayout>
  );
}
