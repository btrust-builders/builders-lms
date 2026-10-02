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
 * Ours, not the comp's — it draws no limit. Mirror the `notices` columns and
 * `NOTICE_TITLE_MAX_LENGTH` / `NOTICE_BODY_MAX_LENGTH` in
 * `apps/backend/src/models/notice.rs`, so the form cannot accept what the
 * server will reject with no visible reason.
 */
export const MAX_NOTICE_TITLE_CHARS = 120;
export const MAX_NOTICE_MESSAGE_CHARS = 2000;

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

/**
 * The stored role vocabulary. Mirrors `users_roles_valid` and `USER_ROLES` in
 * `apps/backend/src/models/user.rs`; the type derives from the array so
 * `narrowed()` has something to check a wire value against (lesson 56).
 */
export const USER_ROLES = ["student", "instructor", "admin", "mentor", "moderator"] as const;

export type UserRole = (typeof USER_ROLES)[number];

/**
 * What each role is called on screen. `instructor` is "Faculty" because that
 * is the design's word; `student` is "Learner" for the same reason.
 */
export const USER_ROLE_LABELS: Record<UserRole, string> = {
  student: "Learner",
  instructor: "Faculty",
  admin: "Admin",
  mentor: "Mentor",
  moderator: "Moderator",
};

/**
 * Role pill colours, keyed on the STORED role so renaming a label cannot
 * repaint a pill. They agree with `AUDIENCE_TONES` for the roles both draw;
 * Admin, which the audience list lacks, takes `primary`. A self-paced learner
 * is picked out in teal at the call site — that is a mode, not a role.
 */
export const USER_ROLE_TONES: Record<UserRole, BadgeTone> = {
  student: "blue",
  instructor: "gray",
  admin: "primary",
  mentor: "purple",
  moderator: "yellow",
};

/**
 * `?role=` to a role, or `""` for no filter. A hand-edited or stale value is
 * NO filter, not a fallback role: `oneOf`'s must-have-a-value shape would turn
 * `?role=garbage` into a learners-only list and write that into every
 * pagination link.
 */
export const asUserRoleFilter = (value: string | undefined): UserRole | "" =>
  USER_ROLES.includes(value as UserRole) ? (value as UserRole) : "";

/** `MAX_INVITES` in the backend: each address costs an Argon2 hash. */
export const MAX_INVITES = 50;

/** `INVITE_MESSAGE_MAX_LENGTH` in the backend. */
export const INVITE_MESSAGE_MAX_LENGTH = 1000;

/**
 * The invite roles, as STORED values, in the order the dialog draws them
 * (Figma 12489:92090).
 *
 * The comp has six chips: two Learner variants ("Live cohort" / "Self-paced")
 * plus four. They are five here. A mode belongs to an enrolment, an enrolment
 * needs a pathway, and the dialog never asks for one — the only place left to
 * put a mode was `users.engagement_mode`, which is marked SUPERSEDED. So both
 * learner chips are one "Learner", and the mode is chosen where the pathway is.
 */
export const INVITE_ROLES = ["student", "admin", "instructor", "mentor", "moderator"] as const;

/**
 * `ChipGroup` takes value/label pairs. For notice types the stored value IS
 * the label — the schema enums over these exact strings — so the pairing is
 * an identity, built once here rather than mapped on every render.
 */
export const NOTICE_TYPE_OPTIONS = identityOptions(NOTICE_TYPES);
/** Value is the stored role, label the screen's word for it. */
export const INVITE_ROLE_OPTIONS = INVITE_ROLES.map((role) => ({
  value: role,
  label: USER_ROLE_LABELS[role],
}));

/** The directory's role filter: every role, plus "any". */
export const USER_ROLE_FILTER_OPTIONS = [
  { value: "", label: "All roles" },
  ...USER_ROLES.map((role) => ({ value: role, label: USER_ROLE_LABELS[role] })),
];

/**
 * The directory's status vocabulary — derived server-side, never stored.
 * Mirrors the CASE in `handlers::users::list_users`.
 */
export const USER_STATUSES = ["active", "inactive", "at-risk"] as const;

export type UserStatus = (typeof USER_STATUSES)[number];

/**
 * Who a notice or an event is broadcast to — Figma 12489:92444, the "Audience
 * search dropdown", six fixed checkbox rows.
 *
 * The comp spells one thing three ways: the dropdown reads "Learners - Live
 * cohort)" (plural, and a stray paren), and the notice chips read "Learner -
 * Live Cohort" (singular, title case). This takes "Learner - Live cohort".
 *
 * Deliberately NOT derived from `INVITE_ROLES`: an audience is a display
 * grouping that includes enrolment modes, while an invite role is a stored
 * `users.roles` value. The overlap is coincidence rather than meaning.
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
