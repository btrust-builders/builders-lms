"use server";

import { revalidatePath } from "next/cache";
import {
  addCohort,
  cohortLearnersForExport,
  removeCohortFaculty,
  removeCohortLearners,
  setCohortLearnerStatus,
  setCohortPublished,
} from "@/lib/mock/cohorts";
import { learnerCsv } from "@/lib/csv";
import { listPathways } from "@/lib/api/pathways";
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

  // Deliberately not in the schema: the catalogue is a table, so the check has
  // to run against it, and a schema must not import server state. A failed
  // fetch is not an absent pathway, so it is a 500 rather than a field error
  // blaming the admin's selection.
  const catalogue = await listPathways();
  const pathway = catalogue.find((p) => p.slug === parsed.data.pathwaySlug);
  if (!pathway) {
    const message = "That pathway no longer exists";
    return { error: message, fieldErrors: { pathwaySlug: [message] } };
  }

  addCohort({
    pathwaySlug: pathway.slug,
    // Passed along rather than looked up later: `lib/data/pathways.ts` is a
    // frozen `as const` and does not know the newer pathways, so the card
    // would print a raw slug.
    pathwayTitle: pathway.title,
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

/* ------------------------------ Detail screen ----------------------------- */

/**
 * The ROUTE, not a concrete path, and that distinction was a bug.
 *
 * `getCohort` matches on id or slug, so the detail page renders under two URLs
 * — but every link into it uses the slug, while these actions are called with
 * the id. Revalidating `/admin/cohorts/${id}` therefore busted a path nobody
 * visits, and a mutation followed by a soft navigation back showed stale data.
 * It went unnoticed because the publish switch is optimistic and the check was
 * a hard reload, which bypasses the router cache entirely.
 *
 * `"page"` against the route pattern matches both URL forms. Still a path
 * rather than a tag, so one call covers every `?page=` of the roster.
 */
const revalidateCohort = () => revalidatePath("/admin/cohorts/[id]", "page");

export async function setCohortPublishedAction(cohortId: string, published: boolean) {
  await requireAdmin();
  setCohortPublished(cohortId, published);
  revalidateCohort();
  // The index card's status pill reads the same record.
  revalidatePath("/admin/cohorts");
}

export async function suspendCohortLearnerAction(cohortId: string, learnerId: string) {
  await requireAdmin();
  setCohortLearnerStatus(cohortId, learnerId, "suspended");
  revalidateCohort();
}

export async function removeCohortLearnerAction(cohortId: string, learnerId: string) {
  await requireAdmin();
  removeCohortLearners(cohortId, [learnerId]);
  revalidateCohort();
  revalidatePath("/admin/cohorts");
}

export async function removeCohortLearnersAction(cohortId: string, ids: readonly string[]) {
  await requireAdmin();
  removeCohortLearners(cohortId, ids);
  revalidateCohort();
  revalidatePath("/admin/cohorts");
}

/**
 * Returns finished CSV text, not rows — the same argument
 * `exportLearnersAction` makes: which columns, in which order, under which
 * labels is one decision and should not straddle the boundary.
 */
export async function exportCohortLearnersAction(cohortId: string, ids: readonly string[]) {
  await requireAdmin();
  return learnerCsv(cohortLearnersForExport(cohortId, ids));
}

export async function removeCohortFacultyAction(cohortId: string, personId: string) {
  await requireAdmin();
  removeCohortFaculty(cohortId, personId);
  revalidateCohort();
  revalidatePath("/admin/cohorts");
}
