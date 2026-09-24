/**
 * Programme options offered on the onboarding form (Figma node 12489:71287).
 *
 * Hardcoded for now: the backend has no pathways or cohorts table, so there is
 * nothing to fetch. Move these behind an API call once it does.
 */
export const PATHWAY_OPTIONS = [
  { value: "mastering-bitcoin", label: "Mastering Bitcoin" },
  { value: "bitcoin-protocol-development", label: "Bitcoin Protocol Development" },
  { value: "lightning-development", label: "Lightning Development" },
  { value: "bitcoin-design", label: "Bitcoin Design" },
] as const;

export const ENGAGEMENT_MODE_OPTIONS = [
  { value: "live-cohort", label: "Live Cohort" },
  { value: "self-paced", label: "Self Paced" },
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
