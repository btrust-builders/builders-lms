import type { FacultyStatus } from "@/lib/validation/faculty-options";

/**
 * A faculty member, as the pathway overview and the cohort screens both carry
 * them.
 *
 * One shape rather than two because the record is the same person: the pathway
 * overview lists them vertically and the cohort detail lays them out in a grid,
 * but both draw the name, the handle, the role, when they were added and
 * whether they are active.
 *
 * No `avatarUrl`. `components/ui/avatar.tsx` explains why at length — there is
 * no avatar column anywhere and nothing uploads one, so initials stand in
 * rather than dressing mock rows up with the designer's stock portraits.
 */
/**
 * Re-exported from `lib/validation/faculty-options.ts`, where the runtime
 * array lives, so no existing import has to move. Same split as
 * `LearnerProgressStatus`.
 */
export type { FacultyStatus };

export interface FacultyPerson {
  id: string;
  name: string;
  handle: string;
  role: string;
  /** Display string, as the comp prints it: "24-6-2026". */
  addedOn: string;
  status: FacultyStatus;
}
