"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { AuthScreen } from "@/components/auth/auth-screen";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Checkbox } from "@/components/ui/checkbox";
import { TextLink } from "@/components/ui/text-link";
import type { ActionState } from "@/lib/types/action-state";

export interface LoginFormProps {
  title: string;
  description: string;
  forgotPasswordHref: string;
  /** Set when the OAuth callback bounced back with ?error=oauth_failed. */
  oauthFailed?: boolean;
}

/**
 * Login — Figma nodes 12489:70744 (student) and 70781 (admin). The two frames
 * are identical apart from the heading, so both routes render this.
 *
 * Note the design labels the password field "Re-type Password"; that is a copy
 * slip on a sign-in screen, so it reads "Password" here.
 */
export function LoginForm({
  title,
  description,
  forgotPasswordHref,
  oauthFailed = false,
}: LoginFormProps) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(login, null);

  return (
    <form action={formAction} noValidate>
      <AuthScreen
        title={title}
        description={description}
        headingSize="xl"
        error={state?.error ?? (oauthFailed ? "Social login failed. Please try again." : null)}
        submitLabel="Login"
        pending={pending}
      >
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={state?.fieldErrors?.email?.[0]}
        />
        <PasswordInput
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          error={state?.fieldErrors?.password?.[0]}
        />
        <div className="flex items-center justify-between">
          <Checkbox name="remember" defaultChecked label="Remember login details" />
          <TextLink href={forgotPasswordHref}>Forgot Password?</TextLink>
        </div>
      </AuthScreen>
    </form>
  );
}
