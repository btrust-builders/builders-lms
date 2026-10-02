import { PATHWAY_OPTIONS } from "@/lib/data/pathways";
import { meanPercent, shareOf } from "@/lib/analytics-display";
import { fixtureEmail, handleOf } from "@/lib/mock/slug";
import type {
  EngagementMonth,
  GradeBucket,
  LearnerAnalyticsPage,
  LearnerAnalyticsRow,
  MetricRow,
  ProgramOverview,
  RiskLearner,
} from "@/lib/types/analytics";
import type { LearnerRow } from "@/lib/types/learners";
import { GRADE_BUCKETS } from "@/lib/validation/analytics-options";

/**
 * MOCK DATA for the Analytics screens, and the aggregations over the fixtures
 * that already exist. None of it is real.
 *
 * There is no analytics endpoint — `apps/backend/src/routes/` exposes only
 * `/health` and `/auth/*` — so this module is shaped as the responses it will
 * become:
 *
 *     const data = programOverview();                          // today
 *     const data = await serverFetch<ProgramOverview>(         // later
 *       `/admin/analytics/overview?range=7d`, { token });
 *
 * ## The hybrid, stated once
 *
 * This module is deliberately in two halves, because the app's data only
 * supports one of them:
 *
 * Everything here is SEEDED — this module is fixture data end to end. The
 * live-cohort population used to be the cohort fixture's invented rosters;
 * cohorts are a Postgres table now, so that population is built here too,
 * from the same per-pathway sizes the fixture had. Wiring analytics to real
 * enrolments is its own slice: it needs a time series nothing records yet.
 *
 * Also SEEDED:
 *   - The twelve-month engagement series. `Notice.createdAt` and `Event.date`
 *     are the ONLY real timestamps in the codebase, and neither is a learner
 *     metric, so there is nothing to bucket by month.
 *   - The self-paced population. A cohort is by definition a live-cohort
 *     intake, and `PathwayStats.selfPacedLearners` is a hardcoded 240 with no
 *     rows behind it, so self-paced learners exist nowhere. They are built
 *     here, deterministically, from the pathways whose `modes` include it.
 *   - Per-learner columns with no field behind them (avg score, last active,
 *     attendance, check-ins) — see `analyticsFor`.
 *
 * The figures will NOT match the comp's 1,700 / 586 / 1,114. Those are literals
 * with no rows behind them, which is the same thing `pendingActionsCount = 24`
 * is already logged as a bug for.
 *
 * DATES ARE LITERALS, never arithmetic on `Date.now()` — a fixture that
 * re-derives itself re-seeds on every HMR reload and cannot be screenshotted
 * twice (lesson 49).
 */

/* ------------------------------ Seeded: chart ----------------------------- */

/**
 * Weekly-active learners rolled up by month, for 2026.
 *
 * Literal `yyyy-mm` keys so the axis labels derive and the series sorts without
 * a Date. Shaped to be readable rather than flat: a February peak, a March
 * trough, a summer climb. Both series stay well inside the 1000 axis ceiling.
 */
export const ENGAGEMENT_SERIES: EngagementMonth[] = [
  { month: "2026-01", live: 284, selfPaced: 252 },
  { month: "2026-02", live: 311, selfPaced: 330 },
  { month: "2026-03", live: 200, selfPaced: 230 },
  { month: "2026-04", live: 270, selfPaced: 292 },
  { month: "2026-05", live: 214, selfPaced: 241 },
  { month: "2026-06", live: 298, selfPaced: 317 },
  { month: "2026-07", live: 284, selfPaced: 252 },
  { month: "2026-08", live: 270, selfPaced: 292 },
  { month: "2026-09", live: 305, selfPaced: 288 },
  { month: "2026-10", live: 284, selfPaced: 305 },
  { month: "2026-11", live: 331, selfPaced: 350 },
  { month: "2026-12", live: 242, selfPaced: 268 },
];

/* -------------------------- Seeded: the self-paced ------------------------- */

const SELF_PACED_NAMES = [
  "Amara Nwosu",
  "Thabo Molefe",
  "Yusra Hassan",
  "Kwabena Osei",
  "Lerato Dlamini",
  "Idris Bello",
  "Nadia Cherif",
  "Emeka Obi",
  "Rehema Juma",
  "Sipho Ndlovu",
  "Fatou Sow",
  "Tendai Moyo",
];

/**
 * How many self-paced learners each pathway carries, and — by being the only
 * list of them — WHICH pathways offer self-paced at all. A slug absent from
 * here gets no rows.
 *
 * This used to cross-check `modes` against the pathway fixtures before falling
 * back to 0, which was the same answer twice: every slug here offers
 * self-paced, and one that does not would score 0 either way. The fixtures are
 * a Postgres table now, and `lib/api` is async while every export below is
 * sync, so the redundant half went rather than turning four call chains
 * async to re-derive a fact this map already states.
 */
const SELF_PACED_ENROLMENT: Record<string, number> = {
  "mastering-bitcoin": 24,
  "bitcoin-from-cli": 14,
  "language-clubs": 11,
  "start-your-career-in-boss-challenge": 8,
};

/**
 * How many live-cohort learners each pathway carries — the sizes the cohort
 * fixture's rosters were generated from, kept so the analytics figures did
 * not move when the cohorts screens went real. They now DISAGREE with those
 * screens (MB - Cohort 1 holds 20 real enrolments, not 35) until analytics
 * reads enrolments too.
 */
const LIVE_ENROLMENT: Record<string, number> = {
  "mastering-bitcoin": 35,
  "bitcoin-from-cli": 40,
  "rust-for-bitcoiners": 22,
  "language-clubs": 12,
  "open-source-fellowship": 4,
};

const STATUS_CYCLE = ["on-track", "completed", "behind", "at-risk", "on-track", "suspended"] as const;

type Mode = "live" | "self-paced";

/**
 * One population of seeded learners: deterministic, not random, so a
 * screenshot repeats. The two modes differ in their id prefix, their progress
 * spread (offset so the two do not draw an identical histogram) and whether
 * they sit in a homegroup.
 */
function buildPopulation(pathwaySlug: string, count: number, mode: Mode): LearnerRow[] {
  const live = mode === "live";
  return Array.from({ length: count }, (_, i) => {
    const name = SELF_PACED_NAMES[i % SELF_PACED_NAMES.length];
    const handle = handleOf(name);
    return {
      id: `${pathwaySlug}-${live ? "L" : "SP"}${i + 1}`,
      name,
      email: fixtureEmail(name),
      countryCode: "NG",
      countryName: "Nigeria",
      enrolledOn: "24-6-2026",
      progress: live ? (i * 17) % 101 : (i * 23 + 9) % 101,
      homegroup: live ? `Homegroup ${"ABCDE"[i % 5]}` : "—",
      status: STATUS_CYCLE[i % STATUS_CYCLE.length],
      githubHandle: handle,
      discordHandle: handle,
    };
  });
}

const POPULATIONS = new Map<string, LearnerRow[]>();

function populationFor(pathwaySlug: string, mode: Mode): LearnerRow[] {
  const key = `${mode}:${pathwaySlug}`;
  const cached = POPULATIONS.get(key);
  if (cached) return cached;
  const sizes = mode === "live" ? LIVE_ENROLMENT : SELF_PACED_ENROLMENT;
  const rows = buildPopulation(pathwaySlug, sizes[pathwaySlug] ?? 0, mode);
  POPULATIONS.set(key, rows);
  return rows;
}

/* ------------------------------- Populations ------------------------------ */

/** A learner plus the pathway they sit under, which is the join every card needs. */
export interface EnrolledLearner {
  learner: LearnerRow;
  pathwaySlug: string;
  pathwayTitle: string;
}

/** Every live-cohort learner. Seeded — see the docblock. */
export function liveLearners(): EnrolledLearner[] {
  return populationOf("live");
}

/** Every self-paced learner. Seeded — see the docblock. */
export function selfPacedLearners(): EnrolledLearner[] {
  return populationOf("self-paced");
}

function populationOf(mode: Mode): EnrolledLearner[] {
  return PATHWAY_OPTIONS.flatMap((option) =>
    populationFor(option.value, mode).map((learner) => ({
      learner,
      pathwaySlug: option.value,
      pathwayTitle: option.label,
    })),
  );
}

const allLearners = (): EnrolledLearner[] => [...liveLearners(), ...selfPacedLearners()];

/* ------------------------------ Aggregations ------------------------------ */

/**
 * The at-risk predicate, defined ONCE.
 *
 * It is the same one the cohort and pathway handlers count as `dropoutRisk`
 * (`status IN ('at-risk', 'behind')`), so those figures and this card agree.
 * Defining it here rather than inline at two call sites is also what fixes the
 * comp's "7 Flagged" badge sitting over five drawn rows.
 */
const isAtRisk = (learner: LearnerRow) =>
  learner.status === "at-risk" || learner.status === "behind";

function pathwayPerformance(rows: EnrolledLearner[]): MetricRow[] {
  return PATHWAY_OPTIONS.map((option) => {
    const percent = meanPercent(
      rows.filter((r) => r.pathwaySlug === option.value).map((r) => r.learner.progress),
    );
    return { key: option.value, label: option.label, percent };
  });
}

function bucketsOver(rows: EnrolledLearner[]): GradeBucket[] {
  const total = rows.length;
  // Both bounds come from the options table, so the label and the predicate
  // are one definition and a reviewer can check them against each other.
  return GRADE_BUCKETS.map((bucket) => {
    const learners = rows.filter(
      (r) => r.learner.progress >= bucket.min && r.learner.progress <= bucket.max,
    ).length;
    return { key: bucket.key, label: bucket.label, learners, percent: shareOf(learners, total) };
  });
}

/**
 * The Grade Distribution card, which Program Overview and Self-Paced BOTH draw
 * over the whole programme — the comp draws the identical card on both frames.
 *
 * Exported so the Self-Paced tab can ask for this one card without going
 * through `programOverview()`, which would build both populations and then
 * discard nine of its ten fields. That it is programme-wide on a tab whose
 * every other figure is self-paced only is deliberate and stated here rather
 * than left to be inferred from the call site.
 */
export const gradeDistribution = () => bucketsOver(allLearners());

function atRiskLearners(rows: EnrolledLearner[]): RiskLearner[] {
  return rows
    .filter((r) => isAtRisk(r.learner))
    // Worst first — the card is a triage list, so the order is the point.
    // Plain compare, not `localeCompare`: these are ASCII fixture slugs with no
    // locale semantics, and the tiebreak fires often enough to matter.
    .sort((a, b) => a.learner.progress - b.learner.progress || (a.learner.id < b.learner.id ? -1 : 1))
    .map((r) => ({
      id: r.learner.id,
      name: r.learner.name,
      pathway: r.pathwayTitle,
      score: r.learner.progress,
      severity: "high" as const,
    }));
}

/** Everything the Program Overview tab renders, in one pass over the rosters. */
export function programOverview(): ProgramOverview {
  const live = liveLearners();
  const selfPaced = selfPacedLearners();
  const rows = [...live, ...selfPaced];

  return {
    totalEnrollments: rows.length,
    liveLearners: live.length,
    selfPacedLearners: selfPaced.length,
    activeLearners: rows.filter((r) => r.learner.status !== "suspended").length,
    averageGrade: meanPercent(rows.map((r) => r.learner.progress)),
    completedLearners: rows.filter((r) => r.learner.status === "completed").length,
    engagement: ENGAGEMENT_SERIES,
    pathwayPerformance: pathwayPerformance(rows),
    gradeBuckets: bucketsOver(rows),
    atRisk: atRiskLearners(rows),
  };
}

/* ------------------------- Seeded: the bar-list cards ---------------------- */

/**
 * "Module Completion Heatmap" — Figma 12489:92957.
 *
 * It is NOT a heatmap; it is the same horizontal bar list as Pathway
 * Performance, and the card name is flagged for the designer.
 *
 * The comp's own rows are placeholder leakage: after "Mod 1/2/3" it lists
 * "Optimization", "Graduation Cap" (an ICON name) and "Open Source Fellowship"
 * (a PATHWAY name). Replaced with six real module names. Values are seeded —
 * nothing in the app records per-module completion — and deliberately span all
 * three bands of the completion ramp so every branch of `completionTone` is
 * reachable in a browser.
 */
export const MODULE_COMPLETION: MetricRow[] = [
  { key: "m1", label: "Mod 1: Bitcoin Fundamentals", percent: 95 },
  { key: "m2", label: "Mod 2: Keys and Addresses", percent: 84 },
  { key: "m3", label: "Mod 3: Coding Lab", percent: 74 },
  { key: "m4", label: "Mod 4: Script and Transactions", percent: 68 },
  { key: "m5", label: "Mod 5: Node Operation", percent: 52 },
  { key: "m6", label: "Mod 6: Capstone Project", percent: 23 },
];

/** "Office Hour Attendance" — Figma 12489:93044. Three weeks, as drawn. */
export const OFFICE_HOURS: MetricRow[] = [
  { key: "w1", label: "Week 1", percent: 72 },
  { key: "w2", label: "Week 2", percent: 58 },
  { key: "w3", label: "Week 3", percent: 81 },
];

/* ----------------------------- Seeded: the rows ---------------------------- */

const PAGE_SIZE = 10;
const MODULES_TOTAL = 3;
const CHECK_INS_TOTAL = 8;

/**
 * The table columns that have no field behind them anywhere in the app: average
 * score, last active, lessons attended and check-ins.
 *
 * Derived from the learner rather than stored, for the reason
 * `buildPopulation` uses `(i * 17) % 101`: deterministic, not random, so a
 * screenshot repeats. `LearnerRow` is deliberately NOT widened to hold these —
 * it is shared with the cohort, group and pathway tables, and adding
 * analytics-only columns there would push seeded data into three shipped
 * screens.
 *
 * `avgScore` is null below any progress at all, which is the "-" the comp
 * prints. `modulesCompleted` is derived FROM progress so the fraction and the
 * bar cannot disagree — the comp draws "1 of 3" at 30.22%, which is the
 * percentage column's bar pasted onto the fraction column.
 */
function analyticsFor(learner: LearnerRow, index: number): LearnerAnalyticsRow {
  const modulesCompleted = Math.round((learner.progress / 100) * MODULES_TOTAL);
  return {
    id: learner.id,
    name: learner.name,
    email: learner.email,
    progress: learner.progress,
    status: learner.status,
    avgScore: learner.progress === 0 ? null : Math.min(100, learner.progress + ((index * 7) % 13)),
    // Literal base, walked backwards by index — never arithmetic on Date.now(),
    // so the column is stable across an HMR reload (lesson 49).
    lastActive: `2026-09-${String(26 - (index % 26)).padStart(2, "0")}`,
    attendance: modulesCompleted,
    modulesCompleted,
    modulesTotal: MODULES_TOTAL,
    checkInsCompleted: Math.round((learner.progress / 100) * CHECK_INS_TOTAL),
    checkInsTotal: CHECK_INS_TOTAL,
  };
}

/**
 * A page of a learner table.
 *
 * Returns the page it SERVED, clamped here and nowhere else. Without that the
 * caller has to re-derive it, which is how this ended up with two clamping
 * rules — one accepting `?page=2.5` and one rejecting it — and with the whole
 * population built twice per render to get `.pages` and then `.rows`.
 */
function pageOf(rows: EnrolledLearner[], page: number): LearnerAnalyticsPage {
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  const start = (safePage - 1) * PAGE_SIZE;
  return {
    rows: rows.slice(start, start + PAGE_SIZE).map((r, i) => analyticsFor(r.learner, start + i)),
    page: safePage,
    total: rows.length,
    pages,
  };
}

/**
 * Everything a table tab renders, from ONE pass over its population.
 *
 * Shaped as the endpoint it will become — `GET /admin/analytics/live?page=2`
 * returns the stats and the page together. Before this the Live tab built the
 * roster three times and the Self-Paced tab five, which is three and five HTTP
 * round-trips the day these are `serverFetch`.
 */
function tabData(rows: EnrolledLearner[], page: number) {
  return {
    stats: {
      size: rows.length,
      averageProgress: meanPercent(rows.map((r) => r.learner.progress)),
      atRisk: rows.filter((r) => isAtRisk(r.learner)).length,
      active: rows.filter((r) => r.learner.status !== "suspended").length,
    },
    table: pageOf(rows, page),
  };
}

/** The Live Cohort tab. Fixture learners, from `LIVE_ENROLMENT`. */
export const liveCohortTab = (page = 1) => tabData(liveLearners(), page);

/** The Self-Paced tab. Seeded learners — see the docblock. */
export const selfPacedTab = (page = 1) => tabData(selfPacedLearners(), page);
