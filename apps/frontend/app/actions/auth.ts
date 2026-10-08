"use server";

import { redirect } from "next/navigation";
import { setAuthCookie, clearAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError, ApiFailure } from "@/lib/api-client";
import type { AuthResponse, MessageResponse } from "@builders-lms/api-types";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  verifyCodeSchema,
} from "@/lib/validation/auth";
import { formText, invalid } from "@/lib/validation/form-errors";
import { landingPath } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import logger, { toError } from "@/lib/logger";

/**
 * Login — Figma node 12489:70744.
 *
 * One sign-in page for everyone; the landing page is decided here from the
 * roles the API returns. The design also has a separate "Admin Login" screen
 * (12489:70781), deliberately not implemented — a second identical form on a
 * second URL is a maintenance cost with no user-facing benefit.
 */
export async function login(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formText(formData, "email"),
    password: formText(formData, "password"),
    remember: formData.get("remember") === "on",
  });
  if (!parsed.success) return invalid(parsed.error);

  const { email, password, remember } = parsed.data;

  let data: AuthResponse;
  try {
    data = await serverFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      return { error: "Invalid email or password" };
    }
    // An API failure was logged by serverFetch, and by the backend with the
    // email under the same request_id.
    if (!(e instanceof ApiFailure)) logger.error({ err: toError(e), email }, "login failed");
    return { error: "Something went wrong" };
  }

  await setAuthCookie(data.token, remember);
  redirect(landingPath(data.user));
}

export async function logout() {
  await clearAuthCookie();
  redirect("/login");
}

/**
 * Shared body of the two screens that POST /auth/forgot-password. Mirrors
 * `submitNewPassword` below: the request screen redirects onward, the resend
 * link returns instead so the verify page never navigates and its countdown
 * survives.
 *
 * NOTE: the backend has no rate limiting, and this re-issues the code —
 * /auth/forgot-password overwrites `password_reset_token_hash`, so any code the
 * user already received stops working.
 */
async function requestResetCode(
  redirectOnward: boolean,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formText(formData, "email"),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { email } = parsed.data;

  try {
    await serverFetch<MessageResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  } catch (e) {
    // Logged by serverFetch and the backend under one request_id.
    if (!(e instanceof ApiFailure)) logger.error({ err: toError(e) }, "reset code request failed");
    return {
      error: redirectOnward
        ? "Something went wrong. Please try again."
        : "Could not resend the code. Please try again.",
    };
  }

  if (!redirectOnward) return null;
  redirect(`/forgot-password/verify?email=${encodeURIComponent(email)}`);
}

/** Forgot Password? — Figma nodes 12489:70818 and 70864. */
export async function forgotPassword(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return requestResetCode(true, formData);
}

/** Re-send from the code-entry screen. Returns rather than redirecting. */
export async function resendResetCode(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return requestResetCode(false, formData);
}

/** Password Reset code entry — Figma nodes 12489:70910 and 70954. */
export async function verifyResetCode(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = verifyCodeSchema.safeParse({
    email: formText(formData, "email"),
    code: formText(formData, "code"),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { email, code } = parsed.data;

  try {
    await serverFetch<MessageResponse>("/auth/forgot-password/verify", {
      method: "POST",
      body: JSON.stringify({ email, code }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Invalid or expired code." };
    }
    // Logged by serverFetch and the backend under one request_id.
    if (!(e instanceof ApiFailure)) logger.error({ err: toError(e) }, "verify reset code failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect(
    `/forgot-password/reset?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`,
  );
}

/**
 * Shared body of the two screens that POST /auth/reset-password. It redirects
 * itself rather than handing a result back — `redirect()` throws, and as long
 * as it sits outside the `try` it propagates out of this helper fine.
 *
 * @param signIn true for account activation, which lands the user in the app;
 *   false for a password reset, which sends them to "All Done!" to log in again.
 */
async function submitNewPassword(
  signIn: boolean,
  formData: FormData,
): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    email: formText(formData, "email"),
    code: formText(formData, "code"),
    password: formText(formData, "password"),
    confirmPassword: formText(formData, "confirmPassword"),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { email, code, password } = parsed.data;

  let auth: AuthResponse;
  try {
    auth = await serverFetch<AuthResponse>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email, code, password }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Invalid or expired code. Please request a new one." };
    }
    // Logged by serverFetch and the backend under one request_id.
    if (!(e instanceof ApiFailure)) logger.error({ err: toError(e) }, "password reset failed");
    return { error: "Something went wrong. Please try again." };
  }

  if (!signIn) redirect("/forgot-password/done");

  await setAuthCookie(auth.token);
  redirect(landingPath(auth.user));
}

/**
 * Set New Password — Figma nodes 12489:70998 and 71045.
 *
 * Deliberately does NOT sign the user in. The "All Done!" screen that follows
 * (node 12489:71183) says "Your password has been reset. Login to access your
 * dashboard" and its only button goes to the login page.
 */
export async function resetPassword(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return submitNewPassword(false, formData);
}

/**
 * "Set Your Password" / Activate account — Figma node 12489:71132.
 *
 * Same endpoint as a reset — the invite carries the ordinary 6-digit code —
 * but this one DOES sign the user in, because "Activate account" has no
 * follow-up screen. Lands on whichever section their role belongs to.
 */
export async function activateAccount(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  return submitNewPassword(true, formData);
}
