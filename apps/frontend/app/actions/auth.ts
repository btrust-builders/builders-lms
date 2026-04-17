"use server";

import { redirect } from "next/navigation";
import { setAuthCookie, clearAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError } from "@/lib/api-client";
import type { AuthResponse, MessageResponse } from "@builders-lms/api-types";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/constants";
import logger, { toError } from "@/lib/logger";

export async function login(prevState: unknown, formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required" };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { error: `Password must be at most ${PASSWORD_MAX_LENGTH} characters` };
  }

  try {
    const data = await serverFetch<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await setAuthCookie(data.token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401)
      return { error: "Invalid email or password" };
    logger.error({ err: toError(e), email }, "login failed");
    return { error: "Something went wrong" };
  }

  redirect("/dashboard");
}

export async function signup(prevState: unknown, formData: FormData) {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!name || !email || !password) {
    return { error: "All fields are required" };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { error: `Password must be at most ${PASSWORD_MAX_LENGTH} characters` };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match" };
  }

  try {
    const data = await serverFetch<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    await setAuthCookie(data.token);
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 409) return { error: "Email already in use." };
      if (e.status === 400) return { error: "Invalid input" };
    }
    logger.error({ err: toError(e), email }, "signup failed");
    return { error: "Something went wrong" };
  }

  redirect("/dashboard");
}

export async function logout() {
  await clearAuthCookie();
  redirect("/login");
}

export async function forgotPassword(prevState: unknown, formData: FormData) {
  const email = formData.get("email") as string;

  if (!email) {
    return { error: "Email is required" };
  }

  try {
    await serverFetch<MessageResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  } catch (e) {
    logger.error({ err: toError(e) }, "forgot password request failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect(`/forgot-password/verify?email=${encodeURIComponent(email)}`);
}

export async function verifyResetCode(prevState: unknown, formData: FormData) {
  const email = formData.get("email") as string;
  const code = formData.get("code") as string;

  if (!email || !code) {
    return { error: "Email and code are required" };
  }
  if (!/^\d{6}$/.test(code)) {
    return { error: "Enter the 6-digit code from your email" };
  }

  try {
    await serverFetch<MessageResponse>("/auth/forgot-password/verify", {
      method: "POST",
      body: JSON.stringify({ email, code }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Invalid or expired code." };
    }
    logger.error({ err: toError(e) }, "verify reset code failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect(
    `/forgot-password/reset?email=${encodeURIComponent(email)}&code=${encodeURIComponent(code)}`,
  );
}

export async function resetPassword(prevState: unknown, formData: FormData) {
  const email = formData.get("email") as string;
  const code = formData.get("code") as string;
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!email || !code || !password) {
    return { error: "All fields are required" };
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters` };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { error: `Password must be at most ${PASSWORD_MAX_LENGTH} characters` };
  }
  if (password !== confirmPassword) {
    return { error: "Passwords do not match" };
  }

  try {
    const data = await serverFetch<AuthResponse>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ email, code, password }),
    });
    await setAuthCookie(data.token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Invalid or expired code. Please request a new one." };
    }
    logger.error({ err: toError(e) }, "password reset failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect("/dashboard");
}
