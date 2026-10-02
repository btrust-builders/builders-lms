import { resolveOption } from "@/lib/options";

/**
 * The engagement-mode vocabulary. Imported by CLIENT components, so it stays
 * tiny and zod-free. `lib/validation/pathway-options.ts` derives its slug union
 * and label map from this, so the onboarding form and the admin screens cannot
 * spell a mode two different ways — which they did until this was the one list.
 * Pathways themselves are the table, offered to onboarding by
 * `GET /catalogue/pathways` (`lib/api/catalogue.ts`).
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

export const resolveEngagementMode = (input: string | null | undefined) =>
  resolveOption(ENGAGEMENT_MODE_OPTIONS, input);
