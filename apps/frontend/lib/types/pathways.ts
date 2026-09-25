/**
 * Shapes for the Pathways admin screens, written as the API responses they will
 * become. Kept out of lib/mock/pathways.ts so the fixtures stay deletable in one
 * commit, matching lib/types/admin.ts.
 */

import type { EngagementMode, PathwayLevel, PathwayStatus } from "@/lib/validation/pathway-options";

export interface Pathway {
  id: string;
  /** URL slug — also what `users.pathway` stores. */
  slug: string;
  title: string;
  description: string;
  level: PathwayLevel;
  status: PathwayStatus;
  weeks: number;
  /** Which modes this pathway is offered in; the detail page switches between them. */
  modes: EngagementMode[];
  /**
   * Cover artwork. Every pathway has one today; null is what a pathway created
   * through the wizard will have until something is uploaded — see
   * components/admin/pathway-cover.tsx for what is drawn then.
   */
  coverUrl: string | null;
}

/** The figures across the top of the detail page, for the pathway as a whole. */
export interface PathwayStats {
  totalLearners: number;
  completionRate: number;
  liveCohortLearners: number;
  selfPacedLearners: number;
}

/** The three alert tiles, which change with the selected mode. */
export interface ModeStats {
  dropoutRisk: number;
  avgCompletionDays: number;
  graduated: number;
}

export interface BreakoutGroup {
  id: string;
  name: string;
  learners: number;
  schedule: string;
}

export interface ExternalLink {
  id: string;
  title: string;
  handle: string;
  actionLabel: string;
}

export interface FacultyContact {
  id: string;
  name: string;
  handle: string;
  role: string;
  addedOn: string;
  status: string;
}

export interface LiveSession {
  id: string;
  title: string;
  scheduledFor: string;
}

/** A row of the self-paced Pacing guide. */
export interface PacingEntry {
  id: string;
  title: string;
  offset: string;
}

export interface PathwayOverview {
  objectives: string[];
  /** Live Cohort only. */
  breakoutGroups: BreakoutGroup[];
  externalLinks: ExternalLink[];
  /** Live Cohort only. */
  faculty: FacultyContact[];
  /** Live Cohort only. */
  liveSessions: LiveSession[];
  /** Self-paced only — the green requirements card. */
  eligibility: string[];
  /** Self-paced only. */
  pacing: PacingEntry[];
}

/**
 * "W.01", "W.02" — derived from position, never stored, so reordering a
 * curriculum renumbers it. Shared because the wizard's Review step and the
 * detail page it redirects to must agree on the format.
 */
export const weekLabel = (index: number) => `W.${String(index + 1).padStart(2, "0")}`;

export interface WeekItem {
  id: string;
  title: string;
  description: string;
}

export interface CurriculumWeek {
  id: string;
  /** "W.01" in the design. */
  label: string;
  title: string;
  items: WeekItem[];
  published: boolean;
  /** "12 hours ago", "To be published 7 days after enrolment", … */
  timing: string;
}

export type LearnerProgressStatus = "on-track" | "completed" | "behind" | "at-risk";

export interface PathwayLearner {
  id: string;
  name: string;
  email: string;
  countryCode: string;
  countryName: string;
  enrolledOn: string;
  progress: number;
  homegroup: string;
  status: LearnerProgressStatus;
}

/** Everything one mode's tabs need. */
export interface PathwayModeDetail {
  stats: ModeStats;
  overview: PathwayOverview;
  curriculum: CurriculumWeek[];
  learners: PathwayLearner[];
  learnerTotal: number;
  learnerPages: number;
}

export interface PathwayDetail {
  pathway: Pathway;
  stats: PathwayStats;
  /** Keyed by engagement mode. */
  modes: Record<EngagementMode, PathwayModeDetail>;
}
