/**
 * MOCK DATA for the Pathways screens. None of this is real.
 *
 * `pathways`, `pathway_weeks`, `pathway_lectures`, `lecture_blocks` and
 * `enrolments` all exist now, and `/admin/pathways` and the detail page's
 * Curriculum and Learners tabs read them. What is left here is the Overview
 * tab, its three alert tiles, and the pathway list the dashboard and cohort
 * screens still import. So the screens run
 * off this module, shaped as the API responses they will become:
 *
 *     const list = pathways;                                  // today
 *     const list = await serverFetch<Pathway[]>(              // later
 *       "/admin/pathways", { token });
 *
 * Content is copied from the Figma frames so the implementation can be compared
 * against the design directly.
 *
 * Every pathway BELOW offers `live-cohort`; some additionally run self-paced.
 * That is a property of these fixtures, NOT of pathways in general — the Create
 * Pathway wizard can make a self-paced-only one. Anything reading `modes` has
 * to resolve against the record rather than assuming live-cohort is there; see
 * the mode resolution in app/admin/pathways/[id]/page.tsx.
 *
 * The slugs and titles are not repeated here — they come from
 * `lib/data/pathways.ts`, which is the one vocabulary. This module adds only the
 * level, duration, description and fixtures the admin screens need. Before that
 * split the same list was stated three times and disagreed each time.
 */

import { countPathways } from "@/lib/types/pathways";
import type {
  ModeStats,
  Pathway,
  PathwayOverview,
} from "@/lib/types/pathways";
import { pathwayLabel, type PathwaySlug } from "@/lib/data/pathways";
import type { EngagementMode } from "@/lib/validation/pathway-options";

/**
 * Slug and title come from the shared vocabulary; the rest is admin-only.
 * The cover is named after the slug, so adding a pathway means dropping one
 * file into public/images/pathways and nothing else.
 *
 * Keyed by slug rather than by position: the two lists are in the same order
 * today, but nothing enforces that, and an insert into PATHWAY_OPTIONS would
 * otherwise silently re-label every pathway below it.
 */
const option = (slug: PathwaySlug) => ({
  id: slug,
  slug,
  title: pathwayLabel(slug),
  coverUrl: `/images/pathways/${slug}.webp`,
});

export const pathways: Pathway[] = [
  {
    ...option("mastering-bitcoin"),
    // The comp's own two lines, which read as a doubled sentence; kept as drawn.
    description: "Theory-based study of Bitcoin fundamentals",
    // The index card draws "Beginner" while the detail header draws
    // "Intermediate" for this same pathway. One value has to win, and the
    // detail page is the more specific screen.
    level: "Intermediate",
    status: "Published",
    weeks: 8,
    modes: ["live-cohort", "self-paced"],
  },
  {
    ...option("bitcoin-from-cli"),
    description: "Hands-on learning with bitcoin-cli",
    level: "Intermediate",
    status: "Draft",
    weeks: 7,
    modes: ["live-cohort", "self-paced"],
  },
  {
    ...option("rust-for-bitcoiners"),
    description: "Learn Rust to contribute to Bitcoin open-source",
    level: "Int./Adv.",
    status: "Draft",
    weeks: 6,
    modes: ["live-cohort"],
  },
  {
    ...option("language-clubs"),
    description: "Learn programming languages used in Bitcoin development (Python, C++)",
    level: "Int./Adv.",
    status: "Published",
    weeks: 6,
    modes: ["live-cohort", "self-paced"],
  },
  {
    ...option("open-source-fellowship"),
    description: "Immersive contribution-driven program for top pathway performers",
    level: "Advanced",
    status: "Published",
    weeks: 10,
    modes: ["live-cohort"],
  },
  {
    ...option("start-your-career-in-boss-challenge"),
    description: "Intensive program to build proof of work in OSS",
    level: "All Levels",
    status: "Draft",
    weeks: 4,
    modes: ["live-cohort", "self-paced"],
  },
];

/**
 * The index's "6 pathways, 2 engagement mode" badge.
 *
 * A function, not two consts: `pathways` is mutated by `addPathway`, and a
 * module-scope `pathways.length` is evaluated once at import and then reports 6
 * forever, over a grid that has grown to seven cards.
 */
export function pathwayCounts() {
  // Delegates so the fixture-backed dashboard tile and the API-backed grid
  // count the same way. Still a function, not a const, because `addPathway`
  // mutates the array.
  return countPathways(pathways);
}

const OBJECTIVES = [
  "Expore how blockchain consensus and proof of work secure the network",
  "Manage keys, wallets, and transactions with sound custody practices",
  "Evaluate scaling solutions including the Lightning network",
  "Reason critically about Bitcoin's economics, risks, and security tradeoffs",
];

/**
 * What the fixtures still hold per mode: the Overview tab and the three alert
 * tiles. Curriculum and learners are tables now, so this is no longer
 * `PathwayModeDetail` — that type described a response shape that no longer
 * exists and has been deleted.
 */
interface FixtureMode {
  stats: ModeStats;
  overview: PathwayOverview;
}

type ModeOverview = PathwayOverview;

/** Every list empty, which is both the "New …" frames and the factory's base. */
const EMPTY_OVERVIEW: ModeOverview = {
  objectives: OBJECTIVES,
  breakoutGroups: [],
  externalLinks: [],
  faculty: [],
  liveSessions: [],
  eligibility: [],
  pacing: [],
};

/**
 * Live Cohort and Self-paced differ only in their Overview tab — the alert
 * stats, the curriculum and the learner roster are the same fixture. Written as
 * a factory so that stays true by construction: the two used to be full literals
 * repeating five of six keys verbatim, which is five chances to drift.
 */
function modeDetail(overview: Partial<ModeOverview>): FixtureMode {
  return {
    stats: { dropoutRisk: 64, avgCompletionDays: 41, graduated: 320 },
    overview: { ...EMPTY_OVERVIEW, ...overview },
  };
}

const LIVE_COHORT = modeDetail({
  breakoutGroups: [
    { id: "a", name: "Group A", learners: 4, schedule: "Thu, Jun 14 • 4:00-5:00 PM" },
    { id: "b", name: "Group B", learners: 3, schedule: "Thu, Jun 14 • 4:00-5:00 PM" },
    { id: "c", name: "Group C", learners: 5, schedule: "Thu, Jun 14 • 4:00-5:00 PM" },
  ],
  externalLinks: [
    {
      id: "1",
      title: "Live cohort community channel",
      handle: "Nostrdev-team-cohort",
      actionLabel: "Open channel",
    },
  ],
  faculty: [
    {
      id: "1",
      name: "Josh Joshua",
      handle: "Adeniyi Sewingam",
      role: "Faculty",
      addedOn: "24-6-2026",
      status: "Active",
    },
  ],
  liveSessions: [
    {
      id: "1",
      title: "Session 1: Intro to Bitcoin & Blockchain Fundamentals",
      scheduledFor: "Thu, Jun 14 • 4:00-5:00 PM GMT",
    },
    {
      id: "2",
      title: "Session 2: Wallets, Keys & Transactions",
      scheduledFor: "Thu, Jun 14 • 4:00-5:00 PM GMT",
    },
    {
      id: "3",
      title: "Session 3: Mining & Proof of Work Consensus",
      scheduledFor: "Thu, Jun 21 • 4:00-5:00 PM GMT",
    },
    {
      id: "4",
      title: "Session 4: The Lightning Network & Scaling",
      scheduledFor: "Thu, Jun 28 • 4:00-5:00 PM GMT",
    },
    {
      id: "5",
      title: "Session 5: Bitcoin Economics & Security Practices",
      scheduledFor: "Thu, Jul 5 • 4:00-5:00 PM GMT",
    },
    {
      id: "6",
      title: "Session 6: Capstone: Building on Bitcoin",
      scheduledFor: "Thu, Jul 12 • 4:00-5:00 PM GMT",
    },
  ],
});

const SELF_PACED = modeDetail({
  externalLinks: [
    {
      id: "1",
      title: "Pathway discord channel",
      handle: "Nostrdev-team",
      actionLabel: "Open channel",
    },
    {
      id: "2",
      title: "Self-paced community channel",
      handle: "Nostrdev-self-paced",
      actionLabel: "Open channel",
    },
    {
      id: "3",
      title: "Office hours",
      handle: "Thursdays, 4:00-5:00 PM GMT • Details",
      actionLabel: "Join Zoom",
    },
  ],
  eligibility: [
    "Complete at least 80% of self-paced weekly assignments",
    "Maintain an average score of 75% or higher",
    "Submit an application with faculty endorsement",
    "Available live cohort seats for your pathway",
  ],
  pacing: [
    {
      id: "1",
      title: "Intro to Bitcoin & Blockchain Fundamentals",
      offset: "1 week after start date",
    },
    { id: "2", title: "Wallets, Keys & Transactions", offset: "2 week after start date" },
    { id: "3", title: "Mining & Proof of Work Consensus", offset: "3 week after start date" },
    { id: "4", title: "The Lightning Network & Scaling", offset: "4 week after start date" },
    {
      id: "5",
      title: "Bitcoin Economics & Security Practices",
      offset: "5 week after start date",
    },
    { id: "6", title: "Capstone: Building on Bitcoin", offset: "6 week after start date" },
  ],
});

const POPULATED: Record<EngagementMode, FixtureMode> = {
  "live-cohort": LIVE_COHORT,
  "self-paced": SELF_PACED,
};

/**
 * The Overview tab's content, still a fixture.
 *
 * `getPathwayDetail` used to return the pathway, its stats, its curriculum and
 * its roster in one object. Three of those four are real tables now, so what
 * is left are these narrow readers — one per thing with no endpoint. Each
 * falls back to the empty shape for an unknown slug rather than returning
 * null, which is what lets a pathway that is a row but not a fixture finally
 * open its detail page instead of 404ing.
 *
 * Each one deletes independently when its endpoint lands.
 */
export function overviewFor(slug: string, mode: EngagementMode): PathwayOverview {
  if (slug === "mastering-bitcoin") return POPULATED[mode].overview;
  const created = CREATED_OBJECTIVES.get(slug);
  return created ? { ...EMPTY_OVERVIEW, objectives: created } : EMPTY_OVERVIEW;
}

/** The three alert tiles. No rows behind them; see `lib/mock/analytics.ts`. */
export function modeStatsFor(slug: string, mode: EngagementMode): ModeStats {
  return slug === "mastering-bitcoin"
    ? POPULATED[mode].stats
    : { dropoutRisk: 0, avgCompletionDays: 0, graduated: 0 };
}

/**
 * The one header figure still invented.
 *
 * Learner counts come from `enrolments` now; completion rate does not, because
 * nothing records a completion. The fixture's 83% stays until it does.
 */
export const fixtureCompletionRate = (slug: string) =>
  slug === "mastering-bitcoin" ? 83 : 0;

/* ------------------------------------------------------------------------- *
 * Mutators
 *
 * Same convention as lib/mock/admin.ts: every write to the fixtures has a name,
 * a cap, and one place to change, and each becomes a `serverFetch` POST when
 * the endpoint exists.
 *
 * Two caveats worth knowing before debugging something surprising. This is
 * process memory: it resets on restart, and an HMR reload of this module in dev
 * drops whatever you just created. And on more than one replica the redirect
 * after creating a pathway can land on an instance that has never seen it.
 * ------------------------------------------------------------------------- */

const MAX_FIXTURES = 20;

/**
 * The part of the Create wizard that has NO TABLE behind it.
 *
 * Just objectives now: `pathway_weeks` and `pathway_lectures` exist, so the
 * curriculum half went to the API and left this a one-field index of what the
 * schema is still missing. It and its one caller go away when objectives get
 * a table.
 */
export interface PathwayDraftContent {
  objectives: string[];
}

/**
 * Record a wizard-created pathway in the fixtures.
 *
 * Takes the row the BACKEND returned rather than the form values, so `status`,
 * `coverUrl` and the rest are whatever Postgres actually stored — this function
 * no longer restates defaults the schema and the handler already own. It adds
 * only `content`, which has nowhere else to go.
 *
 * Still needed because the detail page, the dashboard tile and the cohorts
 * dropdown all read these fixtures; `/admin/pathways` is the only screen on the
 * table so far.
 *
 * KNOWN LIMITATION: `lib/data/pathways.ts` is the learner-facing vocabulary
 * and is `as const`, so it cannot grow at runtime — and must not, since a
 * client component imports it. A created pathway is therefore invisible to
 * the onboarding picker and the dashboard's distribution chart.
 */
export function addPathway(created: Pathway, content: PathwayDraftContent): void {
  pathways.unshift(created);
  pathways.length = Math.min(pathways.length, MAX_FIXTURES);

  CREATED_OBJECTIVES.set(created.slug, content.objectives);
}

/**
 * What the wizard collected, for the pathways it created. Kept beside the
 * fixtures rather than inside `Pathway` because it is detail-page shaped, and
 * `Pathway` is the list shape.
 */
const CREATED_OBJECTIVES = new Map<string, string[]>();

/* ------------------------------------------------------------------------- *
 * Row actions
 *
 * What the dropdown menus on the detail screens write through. Same convention
 * as the mutators above and as lib/mock/admin.ts: every write has a name and
 * one place to change, and each becomes a `serverFetch` when the endpoint
 * exists.
 * ------------------------------------------------------------------------- */

/** The three kinds the External Links menu offers, and how each presents. */
const EXTERNAL_LINK_KINDS = {
  discord: { title: "Discord channel", handle: "Not set", actionLabel: "Open channel" },
  "video-call": { title: "Video Call Session", handle: "Not set", actionLabel: "Join call" },
  other: { title: "External link", handle: "Not set", actionLabel: "Open link" },
} as const;

export type ExternalLinkKind = keyof typeof EXTERNAL_LINK_KINDS;

export function addExternalLink(mode: EngagementMode, kind: ExternalLinkKind) {
  const overview = POPULATED[mode].overview;
  overview.externalLinks.push({ id: crypto.randomUUID(), ...EXTERNAL_LINK_KINDS[kind] });
}

export function publishPathway(pathwayId: string) {
  const pathway = pathways.find((p) => p.id === pathwayId || p.slug === pathwayId);
  if (pathway) pathway.status = "Published";
}
