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
    const data = await serverFetch<MessageResponse>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    return { success: data.message };
  } catch (e) {
    logger.error({ err: toError(e) }, "forgot password request failed");
    return { error: "Something went wrong. Please try again." };
  }
}

export async function resetPassword(prevState: unknown, formData: FormData) {
  const token = formData.get("token") as string;
  const password = formData.get("password") as string;
  const confirmPassword = formData.get("confirmPassword") as string;

  if (!token || !password) {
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
    await serverFetch<MessageResponse>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 400) {
      return { error: "Invalid or expired reset link. Please request a new one." };
    }
    logger.error({ err: toError(e) }, "password reset failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect("/login?reset=success");
}
