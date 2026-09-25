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
 * INVARIANT: every pathway offers `live-cohort`. Some additionally run
 * self-paced. The detail page relies on this to default `?mode=live-cohort`
 * without having to check whether a given pathway supports it.
 *
 * The slugs and titles are not repeated here — they come from
 * `lib/data/pathways.ts`, which is the one vocabulary. This module adds only the
 * level, duration, description and fixtures the admin screens need. Before that
 * split the same list was stated three times and disagreed each time.
 */

import type {
  CurriculumWeek,
  Pathway,
  PathwayDetail,
  PathwayLearner,
  PathwayModeDetail,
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

/** "6 pathways, 2 engagement mode" — derived so the badge cannot go stale. */
export const pathwayCount = pathways.length;
export const engagementModeCount = new Set(pathways.flatMap((p) => p.modes)).size;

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
      { id: "i1", title: "Study Materials", description: "Brief description of lecture" },
      { id: "i2", title: "Discussion Questions", description: "Brief description of lecture" },
      { id: "i3", title: "Weekly Gameplan", description: "Brief description of lecture" },
      { id: "i4", title: "Assignments", description: "Brief description of lecture" },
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

const EMPTY: Record<EngagementMode, PathwayModeDetail> = {
  "live-cohort": EMPTY_MODE,
  "self-paced": EMPTY_MODE,
};

/**
 * Only "Mastering Bitcoin" carries the populated fixture; every other pathway
 * returns the empty shape. That is deliberate — the design specifies both states
 * and this is what makes the empty one reachable in the browser.
 */
export function getPathwayDetail(id: string): PathwayDetail | null {
  const pathway = pathways.find((p) => p.id === id || p.slug === id);
  if (!pathway) return null;
  if (pathway.id !== "mastering-bitcoin") {
    return {
      pathway,
      stats: { totalLearners: 0, completionRate: 0, liveCohortLearners: 0, selfPacedLearners: 0 },
      modes: EMPTY,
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
