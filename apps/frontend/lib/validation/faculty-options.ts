/**
 * The faculty vocabulary, as a runtime array with the type derived from it.
 *
 * `FacultyStatus` was a bare union in `lib/types/faculty.ts` — the last of the
 * three. `PATHWAY_STATUSES` and `LEARNER_PROGRESS_STATUSES` both filled the
 * same gap for the same reason (lesson 56): the type alone gives `narrowed()`
 * nothing to check a wire value against, and the backend constrains the column
 * with a CHECK that ts-rs cannot express as a union.
 *
 * Capitalised, because these are the design's own words and the badge renders
 * them directly. Mirrors `pathway_faculty_status_valid`.
 *
 * zod-free and fixture-free, like the other `*-options` modules, so a client
 * component can import it (lesson 40).
 */
export const FACULTY_STATUSES = ["Active", "Inactive"] as const;

export type FacultyStatus = (typeof FACULTY_STATUSES)[number];
