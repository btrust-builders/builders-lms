"use server";

import { revalidatePath } from "next/cache";
import { addEvent } from "@/lib/mock/events";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { scheduleEventSchema } from "@/lib/validation/events";

/**
 * Schedule Event — Figma 12489:74335.
 *
 * The modal collects no host, but the event row prints one, so the admin who
 * scheduled it becomes the host. `requireAdmin()` already returns the name, so
 * this needs no extra control — and inventing a Host field the comp does not
 * draw would be inventing design. Raised with the designer.
 */
export async function scheduleEvent(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // A server action is its own POST entry point.
  const admin = await requireAdmin();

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

  addEvent({ ...parsed.data, host: admin.name });

  revalidatePath("/admin/notices");
  return null;
}
