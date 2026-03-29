"use server";

import { redirect } from "next/navigation";
import { setAuthCookie, clearAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError } from "@/lib/api-client";
import type { AuthResponse } from "@builders-lms/api-types";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "@/lib/constants";
import logger from "@/lib/logger";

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
    logger.error({ err: e instanceof Error ? e : new Error(String(e)), email }, "login failed");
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
    logger.error({ err: e instanceof Error ? e : new Error(String(e)), email }, "signup failed");
    return { error: "Something went wrong" };
  }

  redirect("/dashboard");
}

export async function logout() {
  await clearAuthCookie();
  redirect("/login");
}
