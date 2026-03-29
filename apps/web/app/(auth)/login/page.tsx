"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import Link from "next/link";
import { AuthLayout } from "@/components/ui/auth-layout";
import { FormField } from "@/components/ui/form-field";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, null);

  return (
    <AuthLayout title="Login" error={state?.error}>
      <form action={formAction}>
        <FormField label="Email" name="email" type="email" required />
        <FormField label="Password" name="password" type="password" required />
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
