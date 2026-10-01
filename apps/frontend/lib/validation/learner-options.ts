/**
 * The learner-progress vocabulary.
 *
 * Here rather than in `lib/types/learners.ts` because this is where the repo
 * keeps zod-free closed vocabularies — the same rule `pathway-options.ts`
 * states. `lib/types/learners.ts` re-exports the type, so no existing import
 * moves.
 *
 * The array exists so the type can derive from it and `oneOf` has something to
 * narrow a wire value against — `status` arrives as a plain string because the
 * backend constrains it with a CHECK, which ts-rs cannot express. It was a
 * bare union until this, the same gap `PATHWAY_STATUSES` filled.
 *
 * Mirrors `enrolments_status_valid`. `suspended` is an administrative state
 * rather than a progress one, but the design gives the roster a single status
 * column, so it shares it.
 */
export const LEARNER_PROGRESS_STATUSES = [
  "on-track",
  "completed",
  "behind",
  "at-risk",
  "suspended",
] as const;

export type LearnerProgressStatus = (typeof LEARNER_PROGRESS_STATUSES)[number];
