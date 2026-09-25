import type { BadgeTone } from "@/components/ui/badge";

/**
 * Group constants and narrowing helpers.
 *
 * NOTHING HERE MAY IMPORT ZOD — same rule, same reason as
 * `lib/validation/cohort-options.ts`. The capacity stepper and the learner
 * picker are client components and need these bounds and labels;
 * `lib/validation/groups.ts` is the half with the schemas.
 */

/**
 * Deliberately not the cohort's 1..500. A cohort may hold five hundred people;
 * a study group may not, and `CapacityInput` takes its bounds as props so the
 * two can disagree without a second component.
 */
export const MIN_GROUP_CAPACITY = 1;
export const MAX_GROUP_CAPACITY = 50;
/** The value the comp draws. A number input has no placeholder to carry it. */
export const DEFAULT_GROUP_CAPACITY = 5;

export const MAX_GROUP_NAME_CHARS = 80;
export const MAX_DISCORD_CHANNEL_CHARS = 100;

/**
 * Reserves a convention rather than a drawn route: nothing in the Groups band
 * draws a sibling page, but the house shape is `/admin/<section>/new` and a
 * group named "New" would mint the slug `new`. One line now against a
 * migration later.
 */
export const NEW_SEGMENT = "new";

/** Past this the picker would put a whole roster in the tab order. */
export const MAX_PICKER_MATCHES = 8;

/** How many avatars the card's overlapping row draws before it overflows. */
export const MAX_GROUP_AVATARS = 5;

export const GROUP_FILLS = ["partial", "filled"] as const;
export type GroupFill = (typeof GROUP_FILLS)[number];

/** Yellow/50 + Yellow/700 and Green/50 + Green/700 — the comp's two pills exactly. */
export const GROUP_FILL_TONES: Record<GroupFill, BadgeTone> = {
  partial: "yellow",
  filled: "green",
};
