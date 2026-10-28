import {
  GROUP_FILL_TONES,
  type GroupFill,
} from "@/lib/validation/group-options";

/**
 * The values a group's membership and capacity imply. Pure, fixture-free, and
 * callable from a client component — the shape of `lib/cohort-display.ts`.
 */

export function groupFill(memberCount: number, capacity: number): GroupFill {
  // `capacity > 0` because the read path should not trust a number it did not
  // validate — a zero-capacity group must not read "Filled group" while empty.
  // `>=` rather than `===` so a group whose capacity was later lowered reads
  // "Filled group" instead of "7/5 members".
  return capacity > 0 && memberCount >= capacity ? "filled" : "partial";
}

export function groupFillLabel(memberCount: number, capacity: number) {
  return groupFill(memberCount, capacity) === "filled"
    ? "Filled group"
    : `${memberCount}/${capacity} members`;
}

export const groupFillTone = (memberCount: number, capacity: number) =>
  GROUP_FILL_TONES[groupFill(memberCount, capacity)];

/** The faculty Homegroups page, on a cohort's tab and a page of Unassigned learners. */
export function facultyGroupsHref(cohort?: string, page = 1) {
  const params = new URLSearchParams();
  if (cohort) params.set("cohort", cohort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/dashboard/groups?${qs}` : "/dashboard/groups";
}

/** One homegroup's faculty page, on a page of its roster. */
export function facultyGroupHref(slug: string, page = 1) {
  const base = `/dashboard/groups/${encodeURIComponent(slug)}`;
  return page > 1 ? `${base}?page=${page}` : base;
}

/**
 * A group's name in a list, with its cohort when the list spans cohorts —
 * every cohort has a "Homegroup A", so the name alone is ambiguous there.
 */
export function groupLabeller(groups: readonly { cohortId: string }[]) {
  const spans = new Set(groups.map((g) => g.cohortId)).size > 1;
  return (g: { name: string; cohortTitle: string }) =>
    spans ? `${g.name} · ${g.cohortTitle}` : g.name;
}
