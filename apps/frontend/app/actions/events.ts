"use server";

import { revalidatePath } from "next/cache";
import { serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { scheduleEventSchema } from "@/lib/validation/events";

/**
 * Schedule Event — Figma 12489:74335. `POST /events`.
 *
 * The modal collects no host, but the event row prints one, so the admin who
 * scheduled it becomes the host — the backend stamps it from the token, which
 * is the only place that knows who is asking. Inventing a Host field the comp
 * does not draw would be inventing design. Raised with the designer.
 */
export async function scheduleEvent(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // A server action is its own POST entry point.
  await requireAdmin();

  const parsed = scheduleEventSchema.safeParse({
    title: formText(formData, "title"),
    type: formText(formData, "type"),
    date: formText(formData, "date"),
    startTime: formText(formData, "startTime"),
    endTime: formText(formData, "endTime"),
    location: formText(formData, "location"),
    capacity: formText(formData, "capacity"),
    audience: formData.getAll("audience").map(String).filter(Boolean),
    description: formText(formData, "description"),
  });
  if (!parsed.success) return invalid(parsed.error);

  try {
    await serverFetch<unknown>("/events", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify(parsed.data),
    });
  } catch {
    return { error: "Could not schedule the event. Try again." };
  }

  revalidatePath("/admin/notices");
  return null;
}
