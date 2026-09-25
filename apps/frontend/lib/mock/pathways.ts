/**
 * MOCK DATA for the Pathways screens. None of this is real.
 *
 * There is no `pathways` table, no `modules`, no `lectures`, no `enrolments` —
 * `apps/backend/src/routes/` exposes only `/health` and `/auth/*`, and
 * `users.pathway` is a bare nullable VARCHAR holding a slug. So the screens run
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

import type {
  Block,
  CurriculumWeek,
  Pathway,
  PathwayDetail,
  PathwayLearner,
  PathwayModeDetail,
  WeekItem,
} from "@/lib/types/pathways";
import { weekLabel } from "@/lib/types/pathways";
import { pathwayLabel, type PathwaySlug } from "@/lib/data/pathways";
import {
  WIZARD_SEGMENT,
  type EngagementMode,
  type PathwayLevel,
} from "@/lib/validation/pathway-options";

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
  return {
    pathways: pathways.length,
    engagementModes: new Set(pathways.flatMap((p) => p.modes)).size,
  };
}

const LEARNERS: PathwayLearner[] = [
  {
    id: "1",
    name: "Gloria Yususf",
    email: "gloria@gmail.com",
    countryCode: "NG",
    countryName: "Nigeria",
    enrolledOn: "24-6-2024",
    progress: 70,
    homegroup: "Homegroup A",
    githubHandle: "gloriayususf",
    discordHandle: "gloriayususf",
    status: "on-track",
  },
  {
    id: "2",
    name: "Abubakar Yusuf",
    email: "yusufabubakar@gmail.com",
    countryCode: "GH",
    countryName: "Ghana",
    enrolledOn: "24-6-2024",
    progress: 50,
    homegroup: "Homegroup B",
    githubHandle: "abubakaryusuf",
    discordHandle: "abubakaryusuf",
    status: "on-track",
  },
  {
    id: "3",
    name: "Kofi Appiah",
    email: "appiahkofy@gmail.com",
    countryCode: "UG",
    countryName: "Uganda",
    enrolledOn: "24-6-2024",
    progress: 100,
    homegroup: "Homegroup C",
    githubHandle: "kofiappiah",
    discordHandle: "kofiappiah",
    status: "completed",
  },
  {
    id: "4",
    name: "Fatima Diallo",
    email: "diallof@gmail.com",
    countryCode: "KE",
    countryName: "Kenya",
    enrolledOn: "24-6-2024",
    progress: 30,
    homegroup: "Homegroup D",
    githubHandle: "fatimadiallo",
    discordHandle: "fatimadiallo",
    status: "behind",
  },
  {
    id: "5",
    name: "Eliah Kiprop",
    email: "eliahkiprop@gmail.com",
    countryCode: "EG",
    countryName: "Egypt",
    enrolledOn: "24-6-2024",
    progress: 40,
    homegroup: "Homegroup E",
    githubHandle: "eliahkiprop",
    discordHandle: "eliahkiprop",
    status: "behind",
  },
  {
    id: "6",
    name: "Zainab Alao",
    email: "zeealao@gmail.com",
    countryCode: "NG",
    countryName: "Nigeria",
    enrolledOn: "24-6-2024",
    progress: 10,
    homegroup: "Homegroup A",
    githubHandle: "zainabalao",
    discordHandle: "zainabalao",
    status: "at-risk",
  },
  {
    id: "7",
    name: "Chinedu Okafor",
    email: "chineduokafor@gmail.com",
    countryCode: "RW",
    countryName: "Rwanda",
    enrolledOn: "24-6-2024",
    progress: 20,
    homegroup: "Homegroup B",
    githubHandle: "chineduokafor",
    discordHandle: "chineduokafor",
    status: "at-risk",
  },
];

const OBJECTIVES = [
  "Expore how blockchain consensus and proof of work secure the network",
  "Manage keys, wallets, and transactions with sound custody practices",
  "Evaluate scaling solutions including the Lightning network",
  "Reason critically about Bitcoin's economics, risks, and security tradeoffs",
];

const CURRICULUM: CurriculumWeek[] = [
  {
    id: "w1",
    label: "W.01",
    title: "Week Title",
    published: true,
    timing: "12 hours ago",
    items: [
      {
        id: "i1",
        title: "Study Materials",
        description: "Brief description of lecture",
        blocks: [],
      },
      {
        id: "i2",
        title: "Discussion Questions",
        description: "Brief description of lecture",
        blocks: [],
      },
      {
        id: "i3",
        title: "Weekly Gameplan",
        description: "Brief description of lecture",
        blocks: [],
      },
      { id: "i4", title: "Assignments", description: "Brief description of lecture", blocks: [] },
    ],
  },
  {
    id: "w2",
    label: "W.02",
    title: "Week Title",
    published: false,
    timing: "To be published 7 days after enrolment",
    items: [],
  },
  {
    id: "w3",
    label: "W.03",
    title: "Week Title",
    published: false,
    timing: "To be published on 2026-08-24 12:00PM GMT+1",
    items: [],
  },
  {
    id: "w4",
    label: "W.04",
    title: "Week Title",
    published: false,
    timing: "To be published 14 days after enrolment",
    items: [],
  },
  {
    id: "w5",
    label: "W.05",
    title: "Week Title",
    published: false,
    timing: "To be published 21 days after enrolment",
    items: [],
  },
];

type ModeOverview = PathwayModeDetail["overview"];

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
function modeDetail(overview: Partial<ModeOverview>): PathwayModeDetail {
  return {
    stats: { dropoutRisk: 64, avgCompletionDays: 41, graduated: 320 },
    overview: { ...EMPTY_OVERVIEW, ...overview },
    curriculum: CURRICULUM,
    learners: LEARNERS,
    learnerTotal: 1723,
    learnerPages: 10,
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

/** A mode with nothing in it yet — the "New …" frames are this, not a redesign. */
const EMPTY_MODE: PathwayModeDetail = {
  stats: { dropoutRisk: 0, avgCompletionDays: 0, graduated: 0 },
  overview: EMPTY_OVERVIEW,
  curriculum: [],
  learners: [],
  learnerTotal: 0,
  learnerPages: 1,
};

const POPULATED: Record<EngagementMode, PathwayModeDetail> = {
  "live-cohort": LIVE_COHORT,
  "self-paced": SELF_PACED,
};

/**
 * Only "Mastering Bitcoin" carries the populated fixture, and every other
 * pathway returns the empty shape — deliberate, because the design specifies
 * both states and this is what makes the empty one reachable in the browser.
 * The exception is a pathway the wizard created, whose objectives and
 * curriculum come from CREATED_DETAIL.
 */
export function getPathwayDetail(id: string): PathwayDetail | null {
  const pathway = pathways.find((p) => p.id === id || p.slug === id);
  if (!pathway) return null;
  if (pathway.id !== "mastering-bitcoin") {
    const created = CREATED_DETAIL.get(pathway.slug);
    const modeDetail: PathwayModeDetail = created
      ? {
          ...EMPTY_MODE,
          overview: { ...EMPTY_OVERVIEW, objectives: created.objectives },
          curriculum: created.curriculum,
        }
      : EMPTY_MODE;
    return {
      pathway,
      stats: { totalLearners: 0, completionRate: 0, liveCohortLearners: 0, selfPacedLearners: 0 },
      modes: { "live-cohort": modeDetail, "self-paced": modeDetail },
    };
  }
  return {
    pathway,
    stats: {
      totalLearners: 625,
      completionRate: 83,
      liveCohortLearners: 385,
      selfPacedLearners: 240,
    },
    modes: POPULATED,
  };
}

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
 * The wizard's own URL segment is a route, so a pathway may not take it as a
 * slug — it would shadow the wizard and be permanently unreachable. Imported
 * rather than retyped so renaming the route cannot silently free it up.
 */
const RESERVED_SLUGS = new Set([WIZARD_SEGMENT]);

function slugify(title: string) {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  // A title of only emoji or CJK slugifies to nothing, and an empty segment is
  // a different route entirely.
  return slug || "pathway";
}

function uniqueSlug(title: string) {
  const base = slugify(title);
  const taken = (slug: string) => RESERVED_SLUGS.has(slug) || pathways.some((p) => p.slug === slug);
  if (!taken(base)) return base;
  for (let n = 2; n < 100; n++) {
    if (!taken(`${base}-${n}`)) return `${base}-${n}`;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

export interface NewPathway {
  title: string;
  description: string;
  level: PathwayLevel;
  durationWeeks: number;
  modes: EngagementMode[];
  objectives: string[];
  weeks: { title: string; description: string; timing: string; items: WeekItem[] }[];
}

/**
 * Add a pathway from the Create wizard.
 *
 * `coverUrl` is null, and that is load-bearing rather than lazy: the fixtures
 * derive theirs as `/images/pathways/<slug>.webp`, and doing that here would
 * point at a file nobody uploaded, so `PathwayCover` would take its `<img>`
 * branch and render a broken image instead of the initials tile it keeps for
 * exactly this case.
 *
 * `status` is Draft — the wizard's button says "Create Pathway", not "Publish",
 * and the detail header's toggle is where publishing happens.
 *
 * KNOWN LIMITATION: `lib/data/pathways.ts` is the learner-facing vocabulary and
 * is `as const`, so it cannot grow at runtime — and it must not, because a
 * client component imports it. A pathway created here is therefore visible to
 * the admin screens but not to the onboarding pathway picker, and not to the
 * dashboard's distribution chart. That resolves when there is a pathways table.
 */
export function addPathway(input: NewPathway): Pathway {
  const slug = uniqueSlug(input.title);

  const pathway: Pathway = {
    id: slug,
    slug,
    title: input.title,
    description: input.description,
    level: input.level,
    status: "Draft",
    weeks: input.durationWeeks,
    modes: input.modes,
    coverUrl: null,
  };

  pathways.unshift(pathway);
  pathways.length = Math.min(pathways.length, MAX_FIXTURES);

  CREATED_DETAIL.set(slug, {
    objectives: input.objectives,
    curriculum: input.weeks.map((week, index) => ({
      id: crypto.randomUUID(),
      label: weekLabel(index),
      title: week.title,
      items: week.items,
      published: false,
      timing: week.timing,
    })),
  });

  return pathway;
}

/**
 * What the wizard collected, for the pathways it created. Kept beside the
 * fixtures rather than inside `Pathway` because it is detail-page shaped, and
 * `Pathway` is the list shape.
 */
const CREATED_DETAIL = new Map<string, { objectives: string[]; curriculum: CurriculumWeek[] }>();

/* ------------------------------------------------------------------------- *
 * Row actions
 *
 * What the dropdown menus on the detail screens write through. Same convention
 * as the mutators above and as lib/mock/admin.ts: every write has a name and
 * one place to change, and each becomes a `serverFetch` when the endpoint
 * exists.
 * ------------------------------------------------------------------------- */

/**
 * The curriculum array a pathway's weeks actually live in.
 *
 * Two sources, because the fixtures have two: "Mastering Bitcoin" shares the
 * module-level CURRICULUM between both of its modes, and a wizard-created
 * pathway keeps its own in CREATED_DETAIL. Returned by reference so the
 * mutators below can splice it in place, which is what makes both modes of a
 * pathway agree without a second write.
 */
function curriculumFor(pathwayId: string): CurriculumWeek[] | null {
  if (pathwayId === "mastering-bitcoin") return CURRICULUM;
  return CREATED_DETAIL.get(pathwayId)?.curriculum ?? null;
}

/** Labels are positional, so anything that reorders or removes must renumber. */
function relabel(weeks: CurriculumWeek[]) {
  weeks.forEach((week, index) => {
    week.label = weekLabel(index);
  });
}

export function deleteWeek(pathwayId: string, weekId: string) {
  const weeks = curriculumFor(pathwayId);
  if (!weeks) return;
  const at = weeks.findIndex((w) => w.id === weekId);
  if (at === -1) return;
  weeks.splice(at, 1);
  relabel(weeks);
}

export function duplicateWeek(pathwayId: string, weekId: string) {
  const weeks = curriculumFor(pathwayId);
  if (!weeks) return;
  const at = weeks.findIndex((w) => w.id === weekId);
  if (at === -1) return;
  const source = weeks[at];
  weeks.splice(at + 1, 0, {
    ...source,
    id: crypto.randomUUID(),
    title: `${source.title} (copy)`,
    // A copy is not published, whatever the original was.
    published: false,
    // `blocks` is copied, not aliased: a shallow spread would leave the copy's
    // lectures pointing at the original's arrays, so editing one would edit both.
    items: source.items.map((item) => ({
      ...item,
      id: crypto.randomUUID(),
      blocks: [...item.blocks],
    })),
  });
  relabel(weeks);
}

export function addWeekItem(pathwayId: string, weekId: string, title: string) {
  const week = curriculumFor(pathwayId)?.find((w) => w.id === weekId);
  if (!week) return;
  week.items.push({
    id: crypto.randomUUID(),
    title,
    description: "Brief description of lecture",
    blocks: [],
  });
}

export function deleteWeekItem(pathwayId: string, weekId: string, itemId: string) {
  const week = curriculumFor(pathwayId)?.find((w) => w.id === weekId);
  if (!week) return;
  const at = week.items.findIndex((i) => i.id === itemId);
  if (at !== -1) week.items.splice(at, 1);
}

export function duplicateWeekItem(pathwayId: string, weekId: string, itemId: string) {
  const week = curriculumFor(pathwayId)?.find((w) => w.id === weekId);
  if (!week) return;
  const at = week.items.findIndex((i) => i.id === itemId);
  if (at === -1) return;
  const source = week.items[at];
  week.items.splice(at + 1, 0, {
    ...source,
    id: crypto.randomUUID(),
    title: `${source.title} (copy)`,
  });
}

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

export function setLearnerStatus(learnerId: string, status: PathwayLearner["status"]) {
  const learner = LEARNERS.find((l) => l.id === learnerId);
  if (learner) learner.status = status;
}

export function deleteLearner(learnerId: string) {
  const at = LEARNERS.findIndex((l) => l.id === learnerId);
  if (at !== -1) LEARNERS.splice(at, 1);
}

/** Find a lecture item across a pathway's weeks — the Content Editor's subject. */
export function findWeekItem(pathwayId: string, itemId: string) {
  const weeks = curriculumFor(pathwayId);
  if (!weeks) return null;
  for (const week of weeks) {
    const item = week.items.find((i) => i.id === itemId);
    if (item) return { week, item };
  }
  return null;
}

/**
 * Replace a lecture's content.
 *
 * Whole-document rather than per-block, because the editor holds the blocks in
 * React state and autosaves the lot — the same shape a `PUT` would take, and it
 * keeps ordering and deletion from needing their own endpoints.
 */
export function saveWeekItemBlocks(pathwayId: string, itemId: string, blocks: Block[]) {
  const found = findWeekItem(pathwayId, itemId);
  if (found) found.item.blocks = blocks;
}

/** Bulk delete, for the learners table's Bulk actions menu. */
export function deleteLearners(ids: readonly string[]) {
  const doomed = new Set(ids);
  for (let i = LEARNERS.length - 1; i >= 0; i--) {
    if (doomed.has(LEARNERS[i].id)) LEARNERS.splice(i, 1);
  }
}

/** The rows a bulk export writes out, in the table's own column order. */
export function learnersForExport(ids: readonly string[]) {
  const wanted = new Set(ids);
  return LEARNERS.filter((l) => wanted.has(l.id));
}

export function publishPathway(pathwayId: string) {
  const pathway = pathways.find((p) => p.id === pathwayId || p.slug === pathwayId);
  if (pathway) pathway.status = "Published";
}
