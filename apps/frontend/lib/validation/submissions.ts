import { z } from "zod";
import { MAX_CRITERION_SCORE, REVIEW_DECISIONS } from "@/lib/validation/submission-options";

/** Mirrors `FEEDBACK_MAX_LENGTH`, in characters (code points) as the API counts them. */
export const FEEDBACK_MAX_LENGTH = 4000;

/**
 * Return Feedback's form — Review Submission (Figma 13728:165786). Only the
 * server action imports this; the review form reads its constants from the
 * zod-free `submission-options.ts` (lesson 40).
 *
 * The rules are `validate_review`'s in `models/submission.rs`, checked here
 * first so a mistake lands against the field that caused it — the API's 422
 * carries no reason. Attempts used up is not checked here: the button is
 * drawn disabled once `attempt` reaches `maxAttempts`, and the API refuses it
 * anyway.
 *
 * `rubricSize` is how many criteria the form drew; "complete" needs a score
 * for each. Feedback is counted in characters (code points), as the API
 * counts it — not the UTF-16 units zod's `.max` counts.
 */
export const reviewSubmissionSchema = z
  .object({
    decision: z.enum(REVIEW_DECISIONS, "Choose how to return this submission."),
    feedback: z
      .string()
      .trim()
      .refine(
        (feedback) => [...feedback].length <= FEEDBACK_MAX_LENGTH,
        `Keep the feedback to at most ${FEEDBACK_MAX_LENGTH} characters.`,
      ),
    rubricSize: z.number().int().nonnegative(),
    scores: z.array(
      z.object({
        criterionId: z.uuid(),
        score: z.number().int().min(1).max(MAX_CRITERION_SCORE),
      }),
    ),
  })
  .superRefine(({ decision, feedback, rubricSize, scores }, ctx) => {
    if (decision === "complete" && scores.length < rubricSize) {
      ctx.addIssue({
        code: "custom",
        path: ["scores"],
        message: "Score every criterion to mark this complete.",
      });
    }
    if (decision === "resubmit" && feedback === "") {
      ctx.addIssue({
        code: "custom",
        path: ["feedback"],
        message: "Write the feedback the learner should act on.",
      });
    }
  });
