"use server";

import { revalidatePath } from "next/cache";
import { mutate, revalidateEnrolments, seg } from "@/lib/api/mutate";
import { requireFaculty } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { flagStudentSchema } from "@/lib/validation/faculty";
import { formText, invalid } from "@/lib/validation/form-errors";

/**
 * Flag one of the caller's learners at-risk — Figma 13728:182668.
 * `POST /faculty/students/{enrolmentId}/flag`: sets the enrolment's status to
 * at-risk and stores the note, in one transaction.
 *
 * Guarded first, before the form is read — an action is reachable by POST
 * without its page; `mutate` guards again for free (`requireUser` is cached).
 *
 * Revalidates every faculty page and every admin roster: the status pill shows
 * on all of them.
 */
export async function flagStudent(
  enrolmentId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireFaculty();

  const parsed = flagStudentSchema.safeParse({ note: formText(formData, "note") });
  if (!parsed.success) return invalid(parsed.error);

  return mutate(
    `/faculty/students/${seg(enrolmentId)}/flag`,
    { method: "POST", body: JSON.stringify({ note: parsed.data.note }) },
    {
      404: "This learner is no longer in one of your cohorts.",
      409: "This learner can no longer be flagged: they have completed or been suspended.",
    },
    () => {
      revalidatePath("/dashboard", "layout");
      revalidateEnrolments();
    },
    requireFaculty,
  );
}
