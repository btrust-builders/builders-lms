/**
 * The engagement-mode vocabulary. Imported by CLIENT components, so it stays
 * tiny and zod-free. `lib/validation/pathway-options.ts` derives its slug union
 * and label map from this, so the onboarding form and the admin screens cannot
 * spell a mode two different ways — which they did until this was the one list.
 *
 * The PATHWAY list used to live here too, frozen at six. It is the table now,
 * offered to onboarding by the public `GET /catalogue/pathways`
 * (`lib/api/catalogue.ts`).
 */
export const ENGAGEMENT_MODE_OPTIONS = [
  { value: "live-cohort", label: "Live Cohort" },
  { value: "self-paced", label: "Self-paced" },
] as const;

const ENGAGEMENT_LABELS = new Map<string, string>(
  ENGAGEMENT_MODE_OPTIONS.map((o) => [o.value, o.label]),
);

/** Resolve a stored value back to its display label, falling back to the raw value. */
export const engagementModeLabel = (value: string) => ENGAGEMENT_LABELS.get(value) ?? value;

/**
 * Accept either a slug or a display label (invite links from the ATS carry the
 * human-readable name) and normalise it to the stored slug.
 */
export function optionResolver(options: readonly { value: string; label: string }[]) {
  return (input: string | null | undefined) => {
    if (!input) return "";
    const needle = input.trim().toLowerCase();
    const hit = options.find(
      (o) => o.value.toLowerCase() === needle || o.label.toLowerCase() === needle,
    );
    return hit?.value ?? "";
  };
}

export const resolveEngagementMode = optionResolver(ENGAGEMENT_MODE_OPTIONS);
