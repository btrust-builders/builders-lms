/**
 * Types and option lists for the Pathways screens.
 *
 * No zod here, following ./admin-options — but note there is no schema module
 * on the other side yet, so this is a types-and-labels file rather than half of
 * a split. It becomes the ./pathways companion when the Create wizard needs one.
 */

import { ENGAGEMENT_MODE_OPTIONS } from "@/lib/data/pathways";

/** Only the type is used anywhere, so the union is written directly. */
export type PathwayLevel = "Beginner" | "Intermediate" | "Int./Adv." | "Advanced" | "All Levels";

export type PathwayStatus = "Published" | "Draft" | "Archived";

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

export const PATHWAY_TABS = ["overview", "curriculum", "learners"] as const;
export type PathwayTab = (typeof PATHWAY_TABS)[number];

export const PATHWAY_TAB_LABELS: Record<PathwayTab, string> = {
  overview: "Overview",
  curriculum: "Curriculum",
  learners: "Learners",
};

/** Narrow a `?mode=`/`?tab=` value, falling back rather than rendering nothing. */
export function asEngagementMode(value: string | undefined): EngagementMode {
  return ENGAGEMENT_MODES.includes(value as EngagementMode)
    ? (value as EngagementMode)
    : "live-cohort";
}

export function asPathwayTab(value: string | undefined): PathwayTab {
  return PATHWAY_TABS.includes(value as PathwayTab) ? (value as PathwayTab) : "overview";
}
