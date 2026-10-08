"use server";

import { redirect } from "next/navigation";
import { ApiError, ApiFailure, serverFetch } from "@/lib/api-client";
import { cohortLearnerOptions } from "@/lib/api/cohorts";
import { mutate, revalidateEnrolments, seg } from "@/lib/api/mutate";
import { getAuthCookie } from "@/lib/auth";
import logger, { toError } from "@/lib/logger";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { DEFAULT_GROUP_CAPACITY } from "@/lib/validation/group-options";
import { autoGenerateSchema, createGroupSchema } from "@/lib/validation/groups";
import type { AutoGenerateGroupsResponse, PersonOptionResponse } from "@builders-lms/api-types";

/*
 * Group membership is `enrolments.group_id`, so every write here revalidates
 * with `revalidateEnrolments`: the cohort roster's Homegroup column and the
 * pathway Overview's Breakout Groups card read the same rows as the groups
 * screens. Suspend is `suspendLearnerAction` — a member IS a pathway
 * enrolment.
 */

/**
 * The cohort's learners, for the Create Group picker. An action rather than
 * page props: serialising every cohort's roster into the index would pay for
 * a modal nobody opened. A failure is an empty list — the picker then says
 * there is nobody to choose rather than spinning forever.
 */
export async function cohortLearnerOptionsAction(
  cohortSlug: string,
): Promise<PersonOptionResponse[]> {
  await requireAdmin();
  try {
    return await cohortLearnerOptions(cohortSlug);
  } catch (err) {
    // An API failure was logged by serverFetch, with its request id.
    if (!(err instanceof ApiFailure)) {
      logger.warn({ err: toError(err), cohortSlug }, "could not load cohort learners for the group picker");
    }
    return [];
  }
}

/**
 * Create Group — Figma 12489:74443 / 74577. `POST /groups`.
 *
 * The backend owns the three checks that need data: the cohort exists (404),
 * the name is free in that cohort (409), and every picked learner is in it
 * (400). Each comes back against the field it is about.
 */
export async function createGroup(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = createGroupSchema.safeParse({
    name: formText(formData, "name"),
    cohortSlug: formText(formData, "cohortSlug"),
    discordChannel: formText(formData, "discordChannel"),
    capacity: formText(formData, "capacity"),
    learnerIds: formData.getAll("learnerIds").map(String).filter(Boolean),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { name, cohortSlug, discordChannel, capacity, learnerIds } = parsed.data;

  try {
    await serverFetch<unknown>("/groups", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify({ cohortSlug, name, capacity, discordChannel, enrolmentIds: learnerIds }),
    });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    const [field, message] =
      status === 404
        ? ["cohortSlug", "That cohort no longer exists"]
        : status === 409
          ? ["name", `That cohort already has a group called ${name}`]
          : status === 400
            ? ["learnerIds", "Some of those learners are not in this cohort"]
            : [null, "Could not create the group. Try again."];
    return field ? { error: message, fieldErrors: { [field]: [message] } } : { error: message };
  }

  revalidateEnrolments();
  return null;
}

/* ------------------------------ Auto-generate ----------------------------- */

type AutoGenerateResult =
  | ({ ok: true } & AutoGenerateGroupsResponse)
  | { ok: false; error: string };

/** Revalidates on a run that created something; the callers word the rest. */
async function autoGenerate(body: object): Promise<AutoGenerateResult> {
  try {
    const result = await serverFetch<AutoGenerateGroupsResponse>("/groups/auto-generate", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify(body),
    });
    if (result.created > 0) revalidateEnrolments();
    return { ok: true, ...result };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { ok: false, error: "That cohort no longer exists" };
    }
    return { ok: false, error: "Could not generate groups. Try again." };
  }
}

export async function autoGenerateForCohortAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = autoGenerateSchema.safeParse({
    cohortSlug: formText(formData, "cohortSlug"),
    discordChannel: formText(formData, "discordChannel"),
    capacity: formText(formData, "capacity"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { cohortSlug, discordChannel, capacity } = parsed.data;

  const result = await autoGenerate({ cohortSlug, capacity, discordBase: discordChannel });
  // The comp draws no error state, so a run that did nothing says so rather
  // than closing.
  const error = !result.ok
    ? result.error
    : result.created === 0
      ? "Every learner in that cohort is already in a group"
      : null;
  return error ? { error, fieldErrors: { cohortSlug: [error] } } : null;
}

/**
 * The all-cohorts run. Takes no input — the comp draws a confirmation, not a
 * form — at the default capacity.
 */
export async function autoGenerateForAllCohortsAction(): Promise<ActionState> {
  await requireAdmin();
  const result = await autoGenerate({ capacity: DEFAULT_GROUP_CAPACITY });
  if (!result.ok) return { error: result.error };
  return result.created === 0 ? { error: "Every learner is already in a group" } : null;
}

/* -------------------------------- Detail ---------------------------------- */

/** Out of THIS GROUP only: the learner stays in the cohort and on the pathway. */
export async function removeGroupMemberAction(
  groupSlug: string,
  enrolmentId: string,
): Promise<ActionState> {
  return mutate(
    `/groups/${seg(groupSlug)}/members/remove`,
    { method: "POST", body: JSON.stringify({ ids: [enrolmentId] }) },
    "That group no longer exists.",
    revalidateEnrolments,
  );
}

/**
 * Delete, then leave the page it was on. Members return to the cohort
 * unassigned. `redirect` throws NEXT_REDIRECT, so it sits outside the try.
 */
export async function deleteGroupAction(groupSlug: string): Promise<ActionState> {
  await requireAdmin();
  try {
    await serverFetch<unknown>(`/groups/${seg(groupSlug)}`, {
      method: "DELETE",
      token: await getAuthCookie(),
    });
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) {
      return { error: "Could not delete the group. Try again." };
    }
    // Already gone: leaving the page is still the right outcome.
  }
  revalidateEnrolments();
  redirect("/admin/groups");
}
