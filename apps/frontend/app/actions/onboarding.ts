"use server";

import { redirect } from "next/navigation";
import { setAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError } from "@/lib/api-client";
import type { AuthResponse } from "@builders-lms/api-types";
import { completeOnboardingSchema } from "@/lib/validation/onboarding";
import { formText, invalid } from "@/lib/validation/form-errors";
import type { ActionState } from "@/lib/types/action-state";
import logger, { toError } from "@/lib/logger";

/**
 * Final submit of the onboarding wizard (Figma node 12489:71092).
 *
 * Re-validates the whole draft server-side — the client already checked each
 * step, but the browser is not a trust boundary — then creates the account and
 * sets the auth cookie so the success screen is reachable.
 */
export async function completeOnboarding(
  prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = completeOnboardingSchema.safeParse({
    email: formText(formData, "email"),
    fullName: formText(formData, "fullName"),
    pathway: formText(formData, "pathway"),
    engagementMode: formText(formData, "engagementMode"),
    country: formText(formData, "country"),
    timezone: formText(formData, "timezone"),
    githubHandle: formText(formData, "githubHandle"),
    discordHandle: formText(formData, "discordHandle"),
    acceptedTerms: formData.get("acceptedTerms") === "on",
    password: formText(formData, "password"),
    confirmPassword: formText(formData, "confirmPassword"),
  });

  if (!parsed.success) return invalid(parsed.error);

  const { email, fullName, password } = parsed.data;

  try {
    // TODO(backend-contract): POST /auth/signup accepts only
    // {name, email, password} (SignupRequest in apps/backend/src/models/user.rs).
    // The wizard also collects pathway, engagementMode, country, timezone,
    // githubHandle and discordHandle — validated above and shown back to the
    // user on the Confirm step — but they are DROPPED here because the users
    // table has no columns for them. When the backend grows a profile payload
    // (or a PATCH /users/me), extend SignupRequest in packages/api-types and
    // send the rest of `parsed.data` alongside these three fields.
    const data = await serverFetch<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify({ name: fullName, email, password }),
    });
    await setAuthCookie(data.token);
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 409) {
        return { error: "An account with this email already exists." };
      }
      if (e.status === 400) return { error: "Invalid input" };
    }
    logger.error({ err: toError(e), email }, "onboarding signup failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect("/onboarding/complete");
}
