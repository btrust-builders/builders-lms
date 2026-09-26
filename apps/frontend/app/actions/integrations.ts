"use server";

import { revalidatePath } from "next/cache";
import { getIntegration, setConnected } from "@/lib/mock/integrations";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import {
  connectIntegrationSchema,
  disconnectIntegrationSchema,
} from "@/lib/validation/integrations";
import { fieldError, formText, invalid } from "@/lib/validation/form-errors";

/**
 * Connect and disconnect an integration — Figma 12489:73117.
 *
 * WHAT THESE ACTUALLY DO: flip a boolean in `lib/mock/integrations.ts`. No
 * third-party call is made, no token is stored, and nothing outside this
 * process changes. The fixture's docblock explains why that is the honest
 * ceiling today — the backend's OAuth flow is sign-in only and keeps no token.
 *
 * `requireAdmin()` is called here as well as on the page: a server action is
 * its own entry point, reachable by POST without ever rendering the page that
 * hosts the form.
 *
 * A conflict on `slug` returns `{ error }` with no `fieldErrors`. `slug` is a
 * hidden input the admin can neither see nor correct, so hanging a validation
 * message on it would point a future generic renderer at an invisible field.
 * `apiKey` is the opposite case and gets one.
 */
export async function connectIntegrationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = connectIntegrationSchema.safeParse({
    slug: formText(formData, "slug"),
    apiKey: formText(formData, "apiKey"),
    // An unchecked checkbox sends nothing at all, so absence is `false`.
    autoMigrate: formData.get("autoMigrate") !== null,
    notifyOnError: formData.get("notifyOnError") !== null,
  });
  if (!parsed.success) return invalid(parsed.error);

  const target = getIntegration(parsed.data.slug);
  if (!target || target.connected) {
    return {
      error: target ? `${target.name} is already connected` : "That integration no longer exists",
    };
  }

  // Whether a key is required is the provider's property, not the submitter's.
  if (target.connectMethod === "api-key" && parsed.data.apiKey.length === 0) {
    return fieldError("apiKey", "Enter the API key or webhook URL");
  }

  setConnected(target, true);
  revalidatePath("/admin/integrations");
  return null;
}

export async function disconnectIntegrationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = disconnectIntegrationSchema.safeParse({ slug: formText(formData, "slug") });
  if (!parsed.success) return invalid(parsed.error);

  const target = getIntegration(parsed.data.slug);
  if (!target?.connected) {
    return { error: "That integration is not connected" };
  }

  setConnected(target, false);
  revalidatePath("/admin/integrations");
  return null;
}
