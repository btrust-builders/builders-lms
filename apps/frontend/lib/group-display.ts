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
