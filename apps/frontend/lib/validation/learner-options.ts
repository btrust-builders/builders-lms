import type { BadgeTone } from "@/components/ui/badge";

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

/**
 * The status pill's words and tone — the rosters' and the Student profile's
 * header. Here, not in `learners-table.tsx`: that is a client module, and a
 * server component importing a plain object from one gets a client reference,
 * not the object (the profile header read `undefined.tone` and 500'd).
 */
export const LEARNER_STATUS: Record<LearnerProgressStatus, { label: string; tone: BadgeTone }> = {
  "on-track": { label: "On track", tone: "green" },
  completed: { label: "Completed", tone: "green" },
  behind: { label: "Behind", tone: "yellow" },
  "at-risk": { label: "At risk", tone: "red" },
  suspended: { label: "Suspended", tone: "gray" },
};

/** Mirrors `FLAG_NOTE_MAX_LENGTH` in `models/enrolment.rs` and the column width. */
export const FLAG_NOTE_MAX_LENGTH = 1000;

/**
 * Why Flag at-risk is disabled, by the status that blocks it. Whether it is
 * blocked is the API's `canFlag` (`UNFLAGGABLE_STATUSES`); this is only the
 * sentence, so the rule is written once.
 */
export const FLAG_BLOCKED_REASONS: Partial<Record<LearnerProgressStatus, string>> = {
  completed: "This learner has completed the pathway.",
  suspended: "This learner is suspended; only an admin can change their status.",
};
