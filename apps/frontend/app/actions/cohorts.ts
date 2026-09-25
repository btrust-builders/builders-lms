"use server";

import { revalidatePath } from "next/cache";
import { addCohort } from "@/lib/mock/cohorts";
import { pathways } from "@/lib/mock/pathways";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { createCohortSchema } from "@/lib/validation/cohorts";

/**
 * Create Cohort — Figma 12489:74924 / 75054.
 *
 * Uses the shared `ActionState` (null means success) rather than a bespoke
 * result type, because unlike `createPathway` this posts a FormData from one
 * modal, every error belongs against a field, and the caller needs nothing back
 * but "it worked" — the modal closes and the grid revalidates underneath it.
 */
export async function createCohort(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // A server action is its own POST entry point; the page's guard does not
  // cover it.
  await requireAdmin();

  const parsed = createCohortSchema.safeParse({
    pathwaySlug: formText(formData, "pathwaySlug"),
    title: formText(formData, "title"),
    startDate: formText(formData, "startDate"),
    endDate: formText(formData, "endDate"),
    capacity: formText(formData, "capacity"),
    facultyIds: formData.getAll("facultyIds").map(String).filter(Boolean),
  });
  if (!parsed.success) return invalid(parsed.error);

  // Deliberately not in the schema: the pathway list grows at runtime through
  // the Create Pathway wizard, so the check has to run against the live
  // fixture, and a schema must not import process state.
  if (!pathways.some((p) => p.slug === parsed.data.pathwaySlug)) {
    const message = "That pathway no longer exists";
    return { error: message, fieldErrors: { pathwaySlug: [message] } };
  }

  addCohort({
    pathwaySlug: parsed.data.pathwaySlug,
    title: parsed.data.title,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    capacityTotal: parsed.data.capacity,
    facultyIds: parsed.data.facultyIds,
  });

  revalidatePath("/admin/cohorts");
  // Both carry a cohort count in their stat row.
  revalidatePath("/admin");
  revalidatePath("/admin/users");
  return null;
}
