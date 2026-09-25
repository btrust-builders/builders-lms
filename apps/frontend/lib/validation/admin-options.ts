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

/** Notice types, in the order the design draws them (Figma 12489:72094). */
export const NOTICE_TYPES = ["Announcement", "Deadline", "Resources"] as const;

/** The six invite roles (Figma 12489:92090). */
export const INVITE_ROLES = [
  "Learner - Live cohort",
  "Learner - Self-paced",
  "Admin",
  "Faculty",
  "Mentor",
  "Moderator",
] as const;
