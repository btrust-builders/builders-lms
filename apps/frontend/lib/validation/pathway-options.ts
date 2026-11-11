/**
 * Types and option lists for the Pathways screens, and the zod-free half of the
 * ./pathways split — ./pathways imports these for its `z.enum`s and re-exports
 * them for server callers.
 *
 * NOTHING HERE MAY IMPORT ZOD, and no client component may reach ./pathways.
 * Every screen in the Create Pathway wizard is a client component that needs
 * these lists; routing them through the schema module would put 63 kB gzip of
 * zod on four admin routes. That has already happened once — see
 * tasks/lessons.md lesson 40.
 */

import type { BadgeTone } from "@/components/ui/badge";
import { ENGAGEMENT_MODE_OPTIONS } from "@/lib/data/pathways";
import { identityOptions, type SelectOption } from "@/lib/options";

/**
 * The wizard's Level select needs these at runtime, so the union is derived
 * from the array rather than written out. Order is the design's, easiest first.
 */
export const PATHWAY_LEVELS = [
  "Beginner",
  "Intermediate",
  "Int./Adv.",
  "Advanced",
  "All Levels",
] as const;

export type PathwayLevel = (typeof PATHWAY_LEVELS)[number];

export const PATHWAY_LEVEL_OPTIONS: readonly SelectOption[] = identityOptions(PATHWAY_LEVELS);

/**
 * Order is the design's. The type derives from the array rather than being
 * written twice, so the two cannot drift, and `oneOf` below has something to
 * narrow a wire value against — the backend constrains `status` with a CHECK,
 * which the type generator cannot express. Mirrors `pathways_status_valid`.
 */
export const PATHWAY_STATUSES = ["Published", "Draft", "Archived"] as const;

export type PathwayStatus = (typeof PATHWAY_STATUSES)[number];

/** A pathway's status badge, on the admin cards and the faculty pathway pages. */
export const PATHWAY_STATUS_TONES: Record<PathwayStatus, BadgeTone> = {
  Published: "green",
  Draft: "yellow",
  Archived: "gray",
};

/**
 * Derived from the one vocabulary in lib/data/pathways.ts so the admin screens
 * and the onboarding form cannot disagree on a label. Matches the
 * `users_engagement_mode_valid` CHECK constraint in Postgres.
 */
export const ENGAGEMENT_MODES = ENGAGEMENT_MODE_OPTIONS.map((o) => o.value);
export type EngagementMode = (typeof ENGAGEMENT_MODE_OPTIONS)[number]["value"];

export const ENGAGEMENT_MODE_LABELS = Object.fromEntries(
  ENGAGEMENT_MODE_OPTIONS.map((o) => [o.value, o.label]),
) as Record<EngagementMode, string>;

/** The mode pills on the faculty Pathways cards — secondary for live, accent for self-paced. */
export const MODE_TONES: Record<EngagementMode, BadgeTone> = {
  "live-cohort": "blue",
  "self-paced": "teal",
};

export const PATHWAY_TABS = ["overview", "curriculum", "learners"] as const;
export type PathwayTab = (typeof PATHWAY_TABS)[number];

export const PATHWAY_TAB_LABELS: Record<PathwayTab, string> = {
  overview: "Overview",
  curriculum: "Curriculum",
  learners: "Learners",
};

/**
 * Narrow an untrusted string to a member of a closed list, falling back rather
 * than rendering nothing. Used for `?mode=`/`?tab=` and for re-reading a draft
 * out of sessionStorage, which is a string typed by nobody. A `fallback` of
 * `undefined` makes it an optional filter (`?status=`).
 */
export function oneOf<T extends string, F extends T | undefined = T>(
  value: unknown,
  allowed: readonly T[],
  fallback: F,
): T | F {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const asEngagementMode = (value: string | undefined) =>
  oneOf(value, ENGAGEMENT_MODES, "live-cohort");

export const asPathwayTab = (value: string | undefined) =>
  oneOf(value, PATHWAY_TABS, "overview");

/**
 * The faculty pathway page's tabs (Figma 13728:167575): the admin page's, with
 * Learners as the comp's "Roster" — the caller's own cohorts' learners.
 */
export const FACULTY_PATHWAY_TABS = ["overview", "curriculum", "roster"] as const;
export type FacultyPathwayTab = (typeof FACULTY_PATHWAY_TABS)[number];

export const FACULTY_PATHWAY_TAB_LABELS: Record<FacultyPathwayTab, string> = {
  overview: "Overview",
  curriculum: "Curriculum",
  roster: "Roster",
};

export const asFacultyPathwayTab = (value: string | undefined) =>
  oneOf(value, FACULTY_PATHWAY_TABS, "overview");

/* --------------------------- Create Pathway wizard -------------------------- */

/**
 * The Engagement Mode chips on step 1. "Both" is a third choice in the UI but
 * not a third mode — `Pathway.modes` is an array, and `MODES_FOR_CHOICE` below
 * is what collapses the choice back into one.
 *
 * Spread from ENGAGEMENT_MODE_OPTIONS rather than retyped. Retyping it is how
 * this list briefly said "Live cohort" where the one vocabulary says
 * "Live Cohort" — the exact drift lib/data/pathways.ts exists to prevent.
 */
export const ENGAGEMENT_CHOICES = [
  ...ENGAGEMENT_MODE_OPTIONS,
  { value: "both", label: "Both" },
] as const;

export type EngagementChoice = (typeof ENGAGEMENT_CHOICES)[number]["value"];

export const MODES_FOR_CHOICE: Record<EngagementChoice, readonly EngagementMode[]> = {
  "live-cohort": ["live-cohort"],
  "self-paced": ["self-paced"],
  both: ["live-cohort", "self-paced"],
};

/** Step 2's "Publish by" chips, shown once a week's availability toggle is on. */
export const PUBLISH_TIMINGS = [
  { value: "date", label: "Publish by Date" },
  { value: "days", label: "Publish by days after enrollment" },
] as const;

export type PublishTiming = (typeof PUBLISH_TIMINGS)[number]["value"];

/** A pathway can run 1 to 52 weeks. Shared by the input's `max` and the schema. */
export const MIN_DURATION_WEEKS = 1;
export const MAX_DURATION_WEEKS = 52;

/**
 * The cap on every "Brief Description" in the wizard. Shared by the inputs'
 * `maxLength`, the "N characters max" hint and the schema, so the form cannot
 * accept something the server will reject with no visible reason.
 */
export const MAX_DESCRIPTION_CHARS = 100;

/**
 * The URL segment the Create wizard lives on, exported here because it is the
 * one module every wizard step already imports. A pathway slugged "new" would
 * shadow the wizard's own route, so the backend reserves it —
 * `RESERVED_SLUGS` in `apps/backend/src/models/pathway.rs`, which is where the
 * check has to live because only the table knows what is taken.
 */
export const WIZARD_SEGMENT = "new";

/**
 * The three kinds the External Links menu offers.
 *
 * Here rather than in `lib/mock/pathways.ts`, where it was: a client
 * component imports the type, the backend CHECKs the same three values, and
 * the fixture it used to sit in is going away. The button caption each kind
 * implies is NOT here — that is presentation, and it lives in
 * `lib/pathway-display.ts` with every other rendered string.
 *
 * Mirrors `pathway_external_links_kind_valid`.
 */
export const EXTERNAL_LINK_KINDS = ["discord", "video-call", "other"] as const;

export type ExternalLinkKind = (typeof EXTERNAL_LINK_KINDS)[number];

/**
 * What a pathway cover may be. The backend identifies the type from the file's
 * first bytes and is the real gate; these exist so the picker and the server
 * action can refuse a wrong file before 2 MB crosses the network. No SVG: one
 * served from our own origin can carry script. Mirrors `MAX_COVER_BYTES` and
 * `sniff` in the backend.
 */
export const COVER_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const MAX_COVER_BYTES = 2 * 1024 * 1024;

/**
 * The image type a file's first bytes name, or `null` — the backend's `sniff`,
 * mirrored. A file's `type` comes from its extension, so a text file renamed
 * `.png` would pass a type check; reading the signature catches it at the
 * picker instead of as a failed upload after Create.
 */
export function sniffCoverType(head: Uint8Array): (typeof COVER_TYPES)[number] | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => head[i] === b);
  const ascii = (text: string, at: number) =>
    [...text].every((ch, i) => head[at + i] === ch.charCodeAt(0));
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (ascii("GIF87a", 0) || ascii("GIF89a", 0)) return "image/gif";
  if (ascii("RIFF", 0) && ascii("WEBP", 8)) return "image/webp";
  return null;
}

/** The first 12 bytes — enough for every signature `sniffCoverType` knows. */
export const COVER_SNIFF_BYTES = 12;

/** The backend's slug shape, checked before a slug is put into an API path. */
export const isPathwaySlug = (value: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
