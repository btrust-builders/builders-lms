"use server";

import { redirect } from "next/navigation";
import { setAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError, ApiFailure } from "@/lib/api-client";
import type { AuthResponse, SignupRequest } from "@builders-lms/api-types";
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

  const {
    email,
    fullName,
    password,
    pathway,
    engagementMode,
    country,
    timezone,
    githubHandle,
    discordHandle,
  } = parsed.data;

  // Typed against the generated contract, so a renamed or missing field is a
  // compile error rather than a silent NULL — every field is optional on the
  // Rust side, so an untyped literal would post happily and drop the value.
  // These carry raw machine values, not the display labels the Confirm screen
  // renders: an ISO alpha-2 country, an IANA timezone, and slugs for pathway
  // and engagement mode.
  const body: SignupRequest = {
    name: fullName,
    email,
    password,
    pathway,
    engagementMode,
    country,
    timezone,
    githubHandle,
    discordHandle,
  };

  try {
    const data = await serverFetch<AuthResponse>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    });
    await setAuthCookie(data.token);
  } catch (e) {
    if (e instanceof ApiError) {
      if (e.status === 409) {
        return { error: "An account with this email already exists." };
      }
      if (e.status === 400) return { error: "Invalid input" };
    }
    // An API failure was logged by serverFetch, and by the backend with the
    // email under the same request_id. What is left is `setAuthCookie`.
    if (!(e instanceof ApiFailure)) logger.error({ err: toError(e), email }, "onboarding signup failed");
    return { error: "Something went wrong. Please try again." };
  }

  redirect("/onboarding/complete");
}
