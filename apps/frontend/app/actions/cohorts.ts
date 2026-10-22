"use server";

import { ApiError, ApiFailure, serverFetch } from "@/lib/api-client";
import { learnersForExport } from "@/lib/api/learners";
import { mutate, revalidateCohorts, revalidateEnrolments, seg } from "@/lib/api/mutate";
import { getAuthCookie } from "@/lib/auth";
import { learnerCsv } from "@/lib/csv";
import logger, { toError } from "@/lib/logger";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { createCohortSchema } from "@/lib/validation/cohorts";

/**
 * Cohort writes, against `/cohorts/*`.
 *
 * Every action re-guards with `requireAdmin()` (the shared `mutate` does it
 * for the rest) and returns `ActionState` rather than `void`: over the network
 * a 500 means the menu closes, the row stays, and nothing would say why.
 * Suspend is `suspendLearnerAction` — a cohort learner IS a pathway enrolment.
 */

/**
 * Create Cohort — Figma 12489:74924 / 75054. `POST /cohorts`.
 *
 * The backend mints the slug, starts it unpublished, and checks that every
 * picked id holds the `faculty` role. A missing pathway comes back as a 404
 * and is put against the pathway field — the only one it can be about.
 */
export async function createCohort(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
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

  try {
    await serverFetch<unknown>("/cohorts", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify(parsed.data),
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      const message = "That pathway no longer exists";
      return { error: message, fieldErrors: { pathwaySlug: [message] } };
    }
    if (error instanceof ApiError && error.status === 409) {
      const message = "Too many cohorts share that title — choose another";
      return { error: message, fieldErrors: { title: [message] } };
    }
    return { error: "Could not create the cohort. Try again." };
  }

  revalidateCohorts();
  return null;
}

export async function setCohortPublishedAction(
  cohortSlug: string,
  published: boolean,
): Promise<ActionState> {
  return mutate(
    `/cohorts/${seg(cohortSlug)}`,
    { method: "PATCH", body: JSON.stringify({ published }) },
    "That cohort no longer exists.",
    revalidateCohorts,
  );
}

/**
 * Take learners out of THIS COHORT. Their pathway enrolment survives; only
 * `cohort_id` is cleared — hence "Remove from cohort", not "Delete user".
 */
export async function removeCohortLearnersAction(
  cohortSlug: string,
  enrolmentIds: readonly string[],
): Promise<ActionState> {
  return mutate(
    `/cohorts/${seg(cohortSlug)}/learners/remove`,
    { method: "POST", body: JSON.stringify({ ids: enrolmentIds }) },
    "That cohort no longer exists.",
    revalidateEnrolments,
  );
}

/**
 * Returns finished CSV text, not rows — which columns, in which order, under
 * which labels is one decision and should not straddle the boundary.
 */
export async function exportCohortLearnersAction(
  cohortSlug: string,
  enrolmentIds: readonly string[],
): Promise<{ ok: true; csv: string } | { ok: false; error: string }> {
  await requireAdmin();
  try {
    const rows = await learnersForExport(`/cohorts/${seg(cohortSlug)}/learners`, enrolmentIds);
    return { ok: true, csv: learnerCsv(rows) };
  } catch (err) {
    // API failures were logged by serverFetch; this catches a fault in
    // building the CSV, which nothing else would see.
    if (!(err instanceof ApiFailure)) logger.error({ err: toError(err), cohortSlug }, "could not export cohort learners");
    return { ok: false, error: "Could not export those learners. Try again." };
  }
}

export async function removeCohortFacultyAction(
  cohortSlug: string,
  assignmentId: string,
): Promise<ActionState> {
  return mutate(
    `/cohorts/${seg(cohortSlug)}/faculty/${seg(assignmentId)}`,
    { method: "DELETE" },
    "That faculty member is no longer on this cohort.",
    revalidateCohorts,
  );
}
