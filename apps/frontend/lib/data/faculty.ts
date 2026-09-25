/**
 * The faculty vocabulary — id, name and role, and nothing else.
 *
 * Same deal as `lib/data/pathways.ts`: this is imported by a **client**
 * component (the Create Cohort faculty picker), so it must stay tiny and free
 * of the fixtures. Importing `lib/mock/admin.ts` there instead would ship the
 * whole paginated users directory to the browser, and that module is mutated by
 * `addInvitedUsers` besides.
 *
 * Hardcoded for now: there is no faculty table and no endpoint. `users` has a
 * role column but no `role` free-text field of the kind the design shows
 * ("Bitcoin Developer", "Developer Advocate"), so these cannot be derived from
 * the directory either.
 *
 * "Josh Joshua" is deliberately the same person as the faculty contact on
 * Mastering Bitcoin's Live Cohort overview, so the two screens agree. The
 * records are not shared: a picker has no use for `handle`, `addedOn` or
 * `status`.
 */
export const FACULTY_OPTIONS = [
  { id: "josh-joshua", name: "Josh Joshua", role: "Bitcoin Developer" },
  { id: "mathew-anders", name: "Mathew Anders", role: "Developer Advocate" },
  { id: "conor-straff", name: "Conor Straff", role: "Bitcoin Developer" },
  { id: "abdul-wahab", name: "Abdul Wahab", role: "Developer Advocate" },
  { id: "umar-kol", name: "Umar Kol", role: "Bitcoin Developer" },
] as const;

export type FacultyOption = (typeof FACULTY_OPTIONS)[number];

const BY_ID = new Map<string, FacultyOption>(FACULTY_OPTIONS.map((f) => [f.id, f]));

/** Resolve picked ids back to records, dropping anything unrecognised. */
export function facultyOptionsByIds(ids: readonly string[]): FacultyOption[] {
  return ids.map((id) => BY_ID.get(id)).filter((f): f is FacultyOption => Boolean(f));
}
