"use server";

import { revalidatePath } from "next/cache";
import { mutate, revalidateEnrolments, seg } from "@/lib/api/mutate";
import { requireFaculty } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { flagStudentSchema } from "@/lib/validation/faculty";
import { formText, invalid } from "@/lib/validation/form-errors";
import { markAttendanceSchema } from "@/lib/validation/live-sessions";
import { reviewSubmissionSchema } from "@/lib/validation/submissions";
import type { MarkAttendanceRequest } from "@builders-lms/api-types";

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

/**
 * Return Feedback on Review Submission — Figma 13728:165786.
 * `POST /faculty/submissions/{id}/review`: saves the rubric scores, sets the
 * status (complete → reviewed, resubmit, lock) and adds the feedback to the
 * thread, in one transaction. A 204, which `serverFetch` returns as no body
 * (lesson 59).
 *
 * The form names each criterion it drew (`criterion`) and sends a criterion's
 * score as `score-{id}` only once one is chosen, so "complete" can be refused
 * here, against the rubric, before the request — the API's 422 says no more
 * than that the review was invalid.
 *
 * Revalidates every faculty page: the queue, its tiles, the dashboard's
 * pending count and the cohort tab all count pending submissions.
 */
export async function reviewSubmission(
  submissionId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireFaculty();

  const criteria = formData.getAll("criterion").map(String);
  const parsed = reviewSubmissionSchema.safeParse({
    decision: formText(formData, "decision"),
    feedback: formText(formData, "feedback"),
    rubricSize: criteria.length,
    scores: criteria.flatMap((criterionId) => {
      const score = formText(formData, `score-${criterionId}`);
      return score ? [{ criterionId, score: Number(score) }] : [];
    }),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { decision, scores, feedback } = parsed.data;
  return mutate(
    `/faculty/submissions/${seg(submissionId)}/review`,
    { method: "POST", body: JSON.stringify({ decision, scores, feedback }) },
    {
      404: "This submission is no longer available.",
      409: "This submission has already been reviewed.",
      422: "This review could not be saved: check the rubric and the feedback, then try again.",
    },
    () => revalidatePath("/dashboard", "layout"),
    requireFaculty,
  );
}

/**
 * The register on Live Session Details — Figma 13728:166643.
 * `POST /faculty/sessions/{id}/attendance`: marks each learner sent present or
 * absent, in one transaction. A 204 (lesson 59).
 *
 * The form sends one `status` and the learners it applies to as repeated
 * `enrolment` fields: a row's menu sends one, Mark all present sends every
 * learner not yet marked — so it never overwrites an absence.
 *
 * Revalidates every faculty page: the index's figures, the cohort's Attendance
 * tile and the register all count marks.
 */
export async function markAttendance(
  sessionId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireFaculty();

  const parsed = markAttendanceSchema.safeParse({
    status: formText(formData, "status"),
    enrolments: formData.getAll("enrolment").map(String),
    unmarkedOnly: formData.get("unmarkedOnly") === "true",
  });
  if (!parsed.success) return invalid(parsed.error);

  const { status, enrolments, unmarkedOnly } = parsed.data;
  const request: MarkAttendanceRequest = {
    marks: enrolments.map((enrolmentId) => ({ enrolmentId, status })),
    unmarkedOnly,
  };
  return mutate(
    `/faculty/sessions/${seg(sessionId)}/attendance`,
    { method: "POST", body: JSON.stringify(request) },
    {
      404: "This session is no longer in one of your cohorts.",
      409: "This session hasn’t started yet, so attendance can’t be marked.",
      422: "Attendance could not be saved: a learner may have left the cohort. Refresh and try again.",
    },
    () => revalidatePath("/dashboard", "layout"),
    requireFaculty,
  );
}
