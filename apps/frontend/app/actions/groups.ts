"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cohortRoster, getCohort } from "@/lib/mock/cohorts";
import {
  addGroup,
  autoGenerateForAllCohorts,
  autoGenerateForCohort,
  deleteGroup,
  groups,
  removeGroupMember,
  setGroupMemberStatus,
} from "@/lib/mock/groups";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { formText, invalid } from "@/lib/validation/form-errors";
import { DEFAULT_GROUP_CAPACITY } from "@/lib/validation/group-options";
import { autoGenerateSchema, createGroupSchema } from "@/lib/validation/groups";

/** What the Create Group picker renders. Not a `LearnerRow` — it needs three fields. */
export interface LearnerOption {
  id: string;
  name: string;
  email: string;
}

/**
 * The cohort's roster, for the Create Group learner picker.
 *
 * An action rather than page props: serialising every cohort's roster into the
 * index would put ~8 kB of flight payload on every visit, most of it for a
 * modal nobody opened. `exportCohortLearnersAction` sets the precedent for an
 * action that returns data rather than mutating.
 */
export async function cohortLearnerOptionsAction(cohortId: string): Promise<LearnerOption[]> {
  await requireAdmin();
  return cohortRoster(cohortId).map((l) => ({ id: l.id, name: l.name, email: l.email }));
}

/**
 * Create Group — Figma 12489:74443 / 74577.
 *
 * Writes `LearnerRow.homegroup` when learners are picked, so it revalidates the
 * cohort detail as well. That one is the ROUTE pattern, not a concrete path:
 * the cohort detail resolves by id or slug, so a single path would miss half
 * the URLs it renders under.
 */
export async function createGroup(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  // A server action is its own POST entry point; the page's guard does not
  // cover it.
  await requireAdmin();

  const parsed = createGroupSchema.safeParse({
    name: formText(formData, "name"),
    cohortId: formText(formData, "cohortId"),
    discordChannel: formText(formData, "discordChannel"),
    capacity: formText(formData, "capacity"),
    learnerIds: formData.getAll("learnerIds").map(String).filter(Boolean),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { name, cohortId, discordChannel, capacity, learnerIds } = parsed.data;

  // Three checks the schema cannot do, because each needs process state.
  const cohort = getCohort(cohortId);
  if (!cohort) {
    const message = "That cohort no longer exists";
    return { error: message, fieldErrors: { cohortId: [message] } };
  }

  const roster = new Set(cohortRoster(cohort.id).map((l) => l.id));
  if (learnerIds.some((id) => !roster.has(id))) {
    const message = "Some of those learners are not in this cohort";
    return { error: message, fieldErrors: { learnerIds: [message] } };
  }

  // Blocked because of the slug, not taste: a duplicate mints
  // "…-homegroup-a-2", a URL that reads like a different group.
  if (groups.some((g) => g.cohortId === cohort.id && g.name.toLowerCase() === name.toLowerCase())) {
    const message = `${cohort.title} already has a group called ${name}`;
    return { error: message, fieldErrors: { name: [message] } };
  }

  addGroup({ name, cohortId: cohort.id, capacity, discordChannel, learnerIds });

  revalidatePath("/admin/groups");
  if (learnerIds.length > 0) revalidatePath("/admin/cohorts/[id]", "page");
  return null;
}

/* ------------------------------ Auto-generate ----------------------------- */

/**
 * Every one of these writes `LearnerRow.homegroup`, so they revalidate the
 * cohort detail as the ROUTE pattern: it resolves by id or slug, and a single
 * concrete path would miss half the URLs it renders under.
 */
function revalidateGroupsAndCohorts() {
  revalidatePath("/admin/groups");
  revalidatePath("/admin/cohorts/[id]", "page");
}

export async function autoGenerateForCohortAction(
  _prevState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdmin();

  const parsed = autoGenerateSchema.safeParse({
    cohortId: formText(formData, "cohortId"),
    discordChannel: formText(formData, "discordChannel"),
    capacity: formText(formData, "capacity"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { cohortId, discordChannel, capacity } = parsed.data;

  const cohort = getCohort(cohortId);
  if (!cohort) {
    const message = "That cohort no longer exists";
    return { error: message, fieldErrors: { cohortId: [message] } };
  }

  const result = autoGenerateForCohort(cohort.id, capacity, discordChannel);
  if (result.created.length === 0) {
    // The comp draws no error state at all, so this says what happened rather
    // than closing on a run that did nothing.
    const message =
      result.reason === "at-capacity"
        ? "There is no room for more groups"
        : `Every learner in ${cohort.title} is already in a group`;
    return { error: message, fieldErrors: { cohortId: [message] } };
  }

  revalidateGroupsAndCohorts();
  return null;
}

/**
 * The all-cohorts run. Takes no input — the comp draws a confirmation, not a
 * form — but keeps the `(prevState, formData)` shape so `ModalShell`'s pending
 * state and disabled Cancel work with no special casing.
 */
export async function autoGenerateForAllCohortsAction(): Promise<ActionState> {
  await requireAdmin();
  const result = autoGenerateForAllCohorts(DEFAULT_GROUP_CAPACITY);
  if (result.created.length === 0) {
    return { error: "Every learner is already in a group" };
  }
  revalidateGroupsAndCohorts();
  return null;
}

/* -------------------------------- Detail ---------------------------------- */

export async function suspendGroupMemberAction(groupId: string, learnerId: string) {
  await requireAdmin();
  setGroupMemberStatus(groupId, learnerId, "suspended");
  revalidateGroupsAndCohorts();
  revalidatePath("/admin/groups/[id]", "page");
}

/** "Delete user" on this screen means "remove from this group" — see the adapter. */
export async function removeGroupMemberAction(groupId: string, learnerId: string) {
  await requireAdmin();
  removeGroupMember(groupId, learnerId);
  revalidateGroupsAndCohorts();
  revalidatePath("/admin/groups/[id]", "page");
}

export async function deleteGroupAction(groupId: string) {
  await requireAdmin();
  deleteGroup(groupId);
  revalidateGroupsAndCohorts();
  // Deliberately NOT revalidating /admin/groups/[id] first — that would render
  // a notFound() frame on the way out. `redirect` throws, so the caller must
  // not wrap this in try/catch or it swallows NEXT_REDIRECT.
  redirect("/admin/groups");
}
