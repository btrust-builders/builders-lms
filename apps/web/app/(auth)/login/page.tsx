"use client";

import { Suspense } from "react";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { login } from "@/app/actions/auth";
import Link from "next/link";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";
import { SocialLoginButtons } from "@/components/ui/social-login-buttons";

function LoginForm() {
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get("reset") === "success";
  const oauthError = searchParams.get("error") === "oauth_failed";
  const [state, formAction, pending] = useActionState(login, null);

  return (
    <AuthLayout title="Login" error={state?.error}>
      {resetSuccess && (
        <p style={{ color: "green", marginBottom: 16 }}>
          Password reset successful. Please log in.
        </p>
      )}
      {oauthError && (
        <p style={{ color: "red", marginBottom: 16 }}>
          Social login failed. Please try again.
        </p>
      )}
      <SocialLoginButtons />
      <form action={formAction}>
        <FormField label="Email" name="email" type="email" required />
        <FormField label="Password" name="password" type="password" required />
        <p style={{ marginTop: 4, marginBottom: 16, fontSize: 14 }}>
          <Link href="/forgot-password">Forgot password?</Link>
        </p>
        <button
          type="submit"
          disabled={pending}
          style={{ padding: "8px 24px" }}
        >
          {pending ? "Logging in..." : "Login"}
        </button>
      </form>
      <p style={{ marginTop: 16 }}>
        Don&apos;t have an account? <Link href="/register">Sign up</Link>
      </p>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
