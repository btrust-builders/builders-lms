/**
 * The pathway vocabulary — slug and display label, and nothing else.
 *
 * The onboarding form renders it as a `<Select>`. It is imported by CLIENT
 * components, so it must stay tiny, zod-free and fixture-free.
 *
 * STALE BY CONSTRUCTION, and knowingly so. `pathways` is a table now and the
 * admin screens read it through `lib/api/pathways.ts`; this list is frozen at
 * the six that existed when it was written, so a newer pathway is invisible to
 * the onboarding picker and to the dashboard's distribution chart, and
 * `pathwayLabel` cannot name it — which is why `createCohort` passes the
 * catalogue's title through to `addCohort` rather than letting the cohort card
 * resolve it.
 *
 * Replacing it needs a PUBLIC catalogue endpoint: `lib/api/pathways.ts` is
 * `import "server-only"` and `GET /pathways` takes an `AdminUser`, while
 * onboarding runs pre-auth. It also widens `PathwaySlug` from a derived union
 * to `string`. Both are decisions of their own, not a tidy-up.
 */
export const PATHWAY_OPTIONS = [
  { value: "mastering-bitcoin", label: "Mastering Bitcoin" },
  { value: "bitcoin-from-cli", label: "Bitcoin from CLI" },
  { value: "rust-for-bitcoiners", label: "Rust for Bitcoiners" },
  { value: "language-clubs", label: "Language Clubs" },
  { value: "open-source-fellowship", label: "Open Source Fellowship" },
  { value: "start-your-career-in-boss-challenge", label: "Start Your Career in BOSS Challenge" },
] as const;

export type PathwaySlug = (typeof PATHWAY_OPTIONS)[number]["value"];

/**
 * The engagement-mode vocabulary, same deal as PATHWAY_OPTIONS above:
 * `lib/validation/pathway-options.ts` derives its slug union and label map from
 * this, so the onboarding form and the admin screens cannot spell a mode two
 * different ways — which they did until this was the one list.
 */
export const ENGAGEMENT_MODE_OPTIONS = [
  { value: "live-cohort", label: "Live Cohort" },
  { value: "self-paced", label: "Self-paced" },
] as const;

const PATHWAY_LABELS = new Map<string, string>(PATHWAY_OPTIONS.map((o) => [o.value, o.label]));
const ENGAGEMENT_LABELS = new Map<string, string>(
  ENGAGEMENT_MODE_OPTIONS.map((o) => [o.value, o.label]),
);

/** Resolve a stored value back to its display label, falling back to the raw value. */
export const pathwayLabel = (value: string) => PATHWAY_LABELS.get(value) ?? value;
export const engagementModeLabel = (value: string) => ENGAGEMENT_LABELS.get(value) ?? value;

/**
 * Accept either a slug or a display label (invite links from the ATS carry the
 * human-readable name) and normalise it to the stored slug.
 */
function resolver(options: readonly { value: string; label: string }[]) {
  return (input: string | null | undefined) => {
    if (!input) return "";
    const needle = input.trim().toLowerCase();
    const hit = options.find(
      (o) => o.value.toLowerCase() === needle || o.label.toLowerCase() === needle,
    );
    return hit?.value ?? "";
  };
}

export const resolvePathway = resolver(PATHWAY_OPTIONS);
export const resolveEngagementMode = resolver(ENGAGEMENT_MODE_OPTIONS);
