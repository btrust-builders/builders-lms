/**
 * One learner row, as the pathway Learners tab and the cohort detail both
 * render it.
 *
 * The two screens draw the same seven columns — user, country, date enrolled,
 * progress, homegroup, status, actions — so they share a table, and a shared
 * table needs a shape that belongs to neither. `lib/types/pathways.ts` keeps
 * `PathwayLearner` as an alias so no existing import moves.
 */
// Imported and re-exported, so every existing importer keeps working while
// the array the type derives from lives in lib/validation/learner-options.ts
// with the other closed vocabularies.
import type { LearnerProgressStatus } from "@/lib/validation/learner-options";
export type { LearnerProgressStatus };

export interface LearnerRow {
  id: string;
  name: string;
  email: string;
  /** ISO 3166 alpha-2, for the flag. */
  countryCode: string;
  countryName: string;
  /** Display string, as the comp prints it. */
  enrolledOn: string;
  /** 0-100. */
  progress: number;
  homegroup: string;
  status: LearnerProgressStatus;
  githubHandle: string;
  discordHandle: string;
}

/** One page of a roster — pathway, cohort or group. */
export interface LearnerPage {
  learners: LearnerRow[];
  total: number;
  /** The page the SERVER settled on after clamping — see `asPageNumber`. */
  page: number;
  totalPages: number;
}
