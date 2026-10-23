/**
 * Shapes for the Pathways admin screens. Every one of them IS an API response
 * now, mapped in `lib/api/*`; they were written this way so the fixtures stayed
 * deletable in one commit, and that is what happened.
 */

import type { CohortRef } from "@/lib/types/cohorts";
import type { FacultyPerson } from "@/lib/types/faculty";
import type { LearnerProgressStatus, LearnerRow } from "@/lib/types/learners";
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

/**
 * The index badge's two numbers.
 *
 * Here rather than beside either caller because the grid badge and the
 * dashboard tile both need them, and counting the same thing two ways is how
 * they come to disagree.
 */
export function countPathways(list: readonly Pathway[]) {
  return {
    pathways: list.length,
    engagementModes: new Set(list.flatMap((p) => p.modes)).size,
  };
}

/** The figures across the top of the detail page, for the pathway as a whole. */
export interface PathwayStats {
  totalLearners: number;
  completionRate: number;
  liveCohortLearners: number;
  selfPacedLearners: number;
}

/**
 * One of a faculty member's pathways, as the faculty Pathways index lists it.
 * The figures are pathway-wide counts; `cohorts` are the caller's own on it.
 */
export interface MyPathway {
  pathway: Pathway;
  learners: number;
  completed: number;
  completionRate: number;
  weeksTotal: number;
  weeksPublished: number;
  lectures: number;
  cohorts: CohortRef[];
}

/** The three alert tiles, which change with the selected mode. */
export interface ModeStats {
  /** Everyone enrolled in this mode, and those who completed — all time. */
  learners: number;
  completed: number;
  /** `completed / learners` as a whole percent; 0 over nobody. */
  completionRate: number;
  dropoutRisk: number;
  /**
   * A MEDIAN, as the tile's own caption says. `null` when nobody on this
   * pathway has completed it — distinct from 0, which would claim they
   * finished the same day they enrolled.
   */
  avgCompletionDays: number | null;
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

/**
 * Kept as an alias so the overview tab's imports do not move. `status` used to
 * be `string`, which let `overview-tab.tsx` hardcode a green badge for a value
 * that could say "Inactive"; it is a union now, so both screens look it up.
 */
export type FacultyContact = FacultyPerson;

/**
 * One row of the Live Sessions card OR the Pacing guide — the same table,
 * drawn by whichever card the mode shows. `timing` is the rendered line:
 * "Thu, Jun 11 • 4:00-5:00 PM GMT" for a dated session, "3 weeks after start
 * date" for an offset. These were two types with two field names for one
 * value, and the mapper filled exactly one of them.
 */
export interface Session {
  id: string;
  title: string;
  timing: string;
}

export interface PathwayOverview {
  objectives: string[];
  /** Live Cohort only. */
  breakoutGroups: BreakoutGroup[];
  externalLinks: ExternalLink[];
  /** Live Cohort only. */
  faculty: FacultyContact[];
  /** Live Sessions on the live-cohort tab, the Pacing guide on self-paced. */
  sessions: Session[];
  /** Drawn on the self-paced tab only — the green requirements card. */
  eligibility: string[];
}

/**
 * "W.01", "W.02" — derived from position, never stored, so reordering a
 * curriculum renumbers it. Shared because the wizard's Review step and the
 * detail page it redirects to must agree on the format.
 */
export const weekLabel = (index: number) => `W.${String(index + 1).padStart(2, "0")}`;

/**
 * The languages the code block's selector offers, as the design lists them.
 * There is no highlighter in the repo, so the value is a label on the block
 * rather than something that changes how the code renders.
 */
export const CODE_LANGUAGES = ["Python", "Javascript", "Solidity", "Rust", "Plain Text"] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

/**
 * One block of a lecture's content — Figma "Content Editor" (12489:85391).
 *
 * A discriminated union rather than a bag of optional fields, so a block cannot
 * be a heading with a `language` on it. `text` carries markdown for the prose
 * kinds; see lib/markdown.ts for exactly which marks are supported and why the
 * set is closed.
 */
export type Block =
  | { id: string; kind: "heading"; text: string }
  | { id: string; kind: "paragraph"; text: string }
  | { id: string; kind: "image"; url: string; alt: string }
  | { id: string; kind: "video"; url: string }
  | { id: string; kind: "document"; url: string; name: string }
  | { id: string; kind: "link"; url: string }
  | { id: string; kind: "code"; text: string; language: CodeLanguage };

export type BlockKind = Block["kind"];

export interface WeekItem {
  id: string;
  title: string;
  description: string;
  /**
   * Lecture content. Empty until someone opens the Content Editor.
   *
   * On the list row for now because there is one consumer and the cost is a few
   * `blocks: []` initialisers. It belongs in its own fetch once content grows a
   * draft/published split or a revision. Read the current shape as convenience,
   * not a decision.
   */
  blocks: Block[];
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

/**
 * `suspended` is an administrative state rather than a progress one, but the
 * design gives the learners table a single status column, so it shares it.
 */

/**
 * Aliases: the Learners tab and the cohort detail draw the same seven columns,
 * so the row shape moved to lib/types/learners.ts when the table was shared.
 * Kept here so no existing import moves.
 */
export type { LearnerProgressStatus };
export type PathwayLearner = LearnerRow;


