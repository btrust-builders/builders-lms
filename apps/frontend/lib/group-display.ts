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

/**
 * 0 -> A, 25 -> Z, 26 -> AA. Bijective base-26, so a cohort that ends up with
 * more than 26 groups keeps getting distinct names instead of colliding.
 */
export function groupLetter(index: number) {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

/** The generator names groups itself; the Auto-generate copy says so. */
export const groupName = (index: number) => `Homegroup ${groupLetter(index)}`;
