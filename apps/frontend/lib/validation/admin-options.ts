/**
 * The closed option lists the admin modals offer.
 *
 * Deliberately kept free of any zod import, for the same reason
 * ./password-rules is: both modals are client components that need nothing but
 * these arrays, and importing them from ./admin — which calls `z.object()` at
 * module scope — pulls the whole of zod into the client bundle. Measured at
 * 270 kB raw / 63 kB gzip on both admin routes before the split.
 *
 * ./admin imports these for its `z.enum(...)`, so the schema and the chips
 * cannot drift apart.
 */

import type { BadgeTone } from "@/components/ui/badge";
import { identityOptions } from "@/lib/options";

/** Notice types, in the order the design draws them (Figma 12489:72094). */
export const NOTICE_TYPES = ["Announcement", "Deadline", "Resources"] as const;

/**
 * Derived from the tuple rather than written out again. `lib/types/admin.ts`
 * used to carry a hand-written union of the same three strings, which is two
 * places for one vocabulary to drift. A type-only import erases at build time,
 * so this costs the client bundle nothing.
 */
export type NoticeKind = (typeof NOTICE_TYPES)[number];

/**
 * Was module-private in `dashboard/latest-notices.tsx`. Promoted because the
 * Notices & Events page draws the same badge, and a second copy of a
 * kind-to-colour map is the one thing here that must not drift.
 */
export const NOTICE_KIND_TONES: Record<NoticeKind, BadgeTone> = {
  Announcement: "green",
  Deadline: "red",
  Resources: "gray",
};

/** The six invite roles (Figma 12489:92090). */
export const INVITE_ROLES = [
  "Learner - Live cohort",
  "Learner - Self-paced",
  "Admin",
  "Faculty",
  "Mentor",
  "Moderator",
] as const;

/**
 * `ChipGroup` takes value/label pairs. For these two lists the stored value IS
 * the label — the schemas enum over these exact strings — so the pairing is an
 * identity, built once here rather than mapped on every render.
 */
export const NOTICE_TYPE_OPTIONS = identityOptions(NOTICE_TYPES);
export const INVITE_ROLE_OPTIONS = identityOptions(INVITE_ROLES);

/**
 * Who a notice or an event is broadcast to — Figma 12489:92444, the "Audience
 * search dropdown", six fixed checkbox rows.
 *
 * The comp spells one thing three ways: the dropdown reads "Learners - Live
 * cohort)" (plural, and a stray paren), the notice chips read "Learner - Live
 * Cohort" (singular, title case), and `INVITE_ROLES` above already ships
 * "Learner - Live cohort". These are the same roles, so this takes the
 * spelling the repo already uses — a second spelling of one role is how a join
 * drifts.
 *
 * Deliberately NOT derived from `INVITE_ROLES` by filtering out "Admin": the
 * overlap is coincidence rather than meaning, a filter destroys the literal
 * tuple type, and adding an admin-only audience later would silently change
 * who can be invited.
 */
export const AUDIENCE_LABELS = [
  "All users",
  "Learner - Live cohort",
  "Learner - Self-paced",
  "Faculty",
  "Mentor",
  "Moderator",
] as const;

export type AudienceLabel = (typeof AUDIENCE_LABELS)[number];

/** Five of the six are tones the `Badge` palette already has. */
export const AUDIENCE_TONES: Record<AudienceLabel, BadgeTone> = {
  // Primary rather than gray, so "everyone" reads as a stronger statement
  // than "Faculty" beside it. The semantic judgment belongs here, in the
  // semantic-to-palette map, not in the palette.
  "All users": "primary",
  "Learner - Live cohort": "blue",
  "Learner - Self-paced": "teal",
  Faculty: "gray",
  Mentor: "purple",
  Moderator: "yellow",
};

/**
 * "All users" is mutually exclusive with the rest.
 *
 * INVENTED — the comp draws six independent checkboxes and says nothing about
 * this. Without the rule `["All users", "Faculty"]` is representable, and it
 * would render a chip row that contradicts itself. Raised with the designer.
 */
export function toggleAudience(
  selected: readonly AudienceLabel[],
  label: AudienceLabel,
): AudienceLabel[] {
  if (selected.includes(label)) return selected.filter((a) => a !== label);
  if (label === "All users") return ["All users"];
  return [...selected.filter((a) => a !== "All users"), label];
}
