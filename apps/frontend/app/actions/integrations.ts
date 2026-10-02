"use server";

import { revalidatePath } from "next/cache";
import { mutate, seg } from "@/lib/api/mutate";
import { PROVIDERS } from "@/lib/data/integrations";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import {
  connectIntegrationSchema,
  disconnectIntegrationSchema,
} from "@/lib/validation/integrations";
import { fieldError, formText, invalid } from "@/lib/validation/form-errors";

/**
 * Connect and disconnect an integration — Figma 12489:73117.
 * `PUT` / `DELETE /integrations/{provider}`.
 *
 * WHAT THESE DO: record the connection (and who made it) and log the event.
 * No third party is contacted and no token is stored — real OAuth per
 * provider is its own slice.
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
const GONE = "That integration no longer exists";
const revalidate = () => revalidatePath("/admin/integrations");

export async function connectIntegrationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = connectIntegrationSchema.safeParse({
    slug: formText(formData, "slug"),
    apiKey: formText(formData, "apiKey"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const provider = PROVIDERS[parsed.data.slug];

  // Whether a key is required is the provider's property, not the submitter's.
  // Required but NOT sent: nothing reads it yet, and a stored secret nothing
  // uses is only a liability. It travels when an import does.
  if (provider.connectMethod === "api-key" && parsed.data.apiKey.length === 0) {
    return fieldError("apiKey", "Enter the API key or webhook URL");
  }

  return mutate(
    `/integrations/${seg(parsed.data.slug)}`,
    { method: "PUT" },
    { 404: GONE, 409: `${provider.name} is already connected` },
    revalidate,
  );
}

export async function disconnectIntegrationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = disconnectIntegrationSchema.safeParse({ slug: formText(formData, "slug") });
  if (!parsed.success) return invalid(parsed.error);

  return mutate(
    `/integrations/${seg(parsed.data.slug)}`,
    { method: "DELETE" },
    { 404: GONE, 409: "That integration is not connected" },
    revalidate,
  );
}
