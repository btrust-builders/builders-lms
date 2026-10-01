import { pathwayLabel, type PathwaySlug } from "@/lib/data/pathways";
import { facultyOptionsByIds } from "@/lib/data/faculty";
import { handleOf, uniqueSlug } from "@/lib/mock/slug";
import { cohortStatus } from "@/lib/cohort-display";
import type { Cohort, CohortDetail, CohortRow, CohortStats } from "@/lib/types/cohorts";
import type { LearnerProgressStatus, LearnerRow } from "@/lib/types/learners";
import type { FacultyPerson } from "@/lib/types/faculty";
import { HISTORY_SEGMENT } from "@/lib/validation/cohort-options";

/**
 * MOCK DATA for the Cohorts screens. None of this is real.
 *
 * There is no `cohorts` table and no `enrolments` — `apps/backend/src/routes/`
 * exposes only `/health` and `/auth/*`. So the screens run off this module,
 * shaped as the API responses they will become:
 *
 *     const rows = cohortRows();                                 // today
 *     const rows = await serverFetch<CohortRow[]>(               // later
 *       "/admin/cohorts", { token });
 *
 * Two caveats. This is process memory: it resets on restart, and an HMR reload of this module in dev drops whatever you just
 * created. On more than one replica the redirect after creating a cohort can
 * land on an instance that has never seen it.
 *
 * Pathway slugs and titles are not repeated here — they come from
 * `lib/data/pathways.ts`, the one vocabulary. That is also why the comp's
 * "Landuage Clubs" and "Open Source Felowship" do not appear: those are typos
 * in a *pathway* name, which is not cohort data, and reproducing them would
 * mean forking the list every other screen reads.
 *
 * THE DATES ARE NOT THE COMP'S. The frames show "May 6 - Aug 6, 2026", which is
 * already in the past, and status is derived from the dates — so seeding it
 * literally would make all six cards read "Completed" and neither of the two
 * pills the design actually draws would be reachable in the browser. The seeds
 * below straddle the build date instead. They are literals rather than
 * arithmetic on `Date.now()` on purpose: a fixture that re-derives itself
 * re-seeds on every HMR reload and cannot be screenshotted twice. They have a
 * shelf life, and the fix for that is a backend, not cleverer fixtures.
 */

/** Faculty, built from the vocabulary so the picker and the fixtures agree. */
function seedFaculty(ids: string[], addedOn: string): FacultyPerson[] {
  return facultyOptionsByIds(ids).map((f) => ({
    id: f.id,
    name: f.name,
    handle: handleOf(f.name),
    role: f.role,
    addedOn,
    status: "Active",
  }));
}

interface Seed {
  pathwaySlug: PathwaySlug;
  title: string;
  startDate: string;
  endDate: string;
  capacityTotal: number;
  enrolled: number;
  facultyIds: string[];
  published: boolean;
}

/**
 * Six cohorts, one per pathway, chosen so every state the design draws is
 * reachable without editing this file: a full one (amber bar + "Full" pill),
 * one with two faculty, one with one, one with none ("No faculty yet"), and
 * both the Live and Upcoming pills.
 */
const SEEDS: Seed[] = [
  {
    pathwaySlug: "mastering-bitcoin",
    title: "MB - Cohort 1",
    startDate: "2026-08-03",
    endDate: "2026-11-06",
    capacityTotal: 40,
    enrolled: 35,
    facultyIds: ["josh-joshua", "mathew-anders"],
    published: true,
  },
  {
    pathwaySlug: "bitcoin-from-cli",
    title: "BC - Cohort 2",
    startDate: "2026-09-01",
    endDate: "2026-12-18",
    capacityTotal: 40,
    // Full: the amber bar and the "Full" pill.
    enrolled: 40,
    facultyIds: ["conor-straff"],
    published: true,
  },
  {
    pathwaySlug: "rust-for-bitcoiners",
    title: "RB - Cohort 1",
    startDate: "2026-07-13",
    endDate: "2026-10-16",
    capacityTotal: 30,
    enrolled: 22,
    // No faculty yet: the inline empty state on the card footer.
    facultyIds: [],
    published: false,
  },
  {
    pathwaySlug: "language-clubs",
    title: "LC - Cohort 3",
    startDate: "2026-10-12",
    endDate: "2027-01-15",
    capacityTotal: 50,
    enrolled: 12,
    facultyIds: ["abdul-wahab", "umar-kol"],
    published: false,
  },
  {
    pathwaySlug: "open-source-fellowship",
    title: "OS - Cohort 1",
    startDate: "2026-11-02",
    endDate: "2027-02-05",
    capacityTotal: 25,
    enrolled: 4,
    facultyIds: ["josh-joshua"],
    published: false,
  },
  {
    // The comp writes this one "SB- Cohort 1". A cohort title IS ours, unlike
    // the pathway names above, so the missing space is corrected here and
    // recorded as a deviation rather than reproduced.
    pathwaySlug: "start-your-career-in-boss-challenge",
    title: "SB - Cohort 1",
    startDate: "2026-12-01",
    endDate: "2027-03-05",
    capacityTotal: 60,
    enrolled: 0,
    facultyIds: ["mathew-anders", "conor-straff"],
    published: false,
  },
];

export const cohorts: Cohort[] = SEEDS.map((seed, index) => ({
  id: `c${index + 1}`,
  slug: `${seed.pathwaySlug}-cohort-${index + 1}`,
  title: seed.title,
  pathwaySlug: seed.pathwaySlug,
  pathwayTitle: pathwayLabel(seed.pathwaySlug),
  startDate: seed.startDate,
  endDate: seed.endDate,
  capacityTotal: seed.capacityTotal,
  enrolled: seed.enrolled,
  faculty: seedFaculty(seed.facultyIds, "24-6-2026"),
  published: seed.published,
  // Descending, so the grid reads in SEEDS order under the newest-first sort.
  createdAt: `2026-09-0${SEEDS.length - index}T09:00:00.000Z`,
}));

/* -------------------------------- Read path ------------------------------- */

/** The grid, newest first. */
export function cohortRows(): CohortRow[] {
  return [...cohorts].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * A function, not a module-scope const: `cohorts` is mutated by `addCohort`,
 * and a const evaluated at import would report six forever over a grid of
 * seven. The rule the retired `pathwayCounts()` was named for.
 */
export function cohortCounts() {
  const rows = cohortRows();
  return {
    cohorts: rows.length,
    pathways: new Set(rows.map((r) => r.pathwaySlug)).size,
    live: rows.filter((r) => cohortStatus(r) === "live").length,
  };
}

/**
 * A cohort's roster, for modules that join against it.
 *
 * `lib/mock/groups.ts` needs this to resolve membership ids back to learners
 * and to write `homegroup` when a group claims someone. The dependency runs
 * one way only — groups imports cohorts, never the reverse — which is what
 * keeps `LearnerRow.homegroup` a plain string this module can own.
 */
export function cohortRoster(cohortId: string): LearnerRow[] {
  return rosterFor(cohortId);
}

/** Matches on id or slug, so a link built from either resolves. */
export function getCohort(idOrSlug: string): CohortRow | null {
  const hit = cohorts.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
  return hit ?? null;
}

/* -------------------------------- Mutators -------------------------------- */

const MAX_FIXTURES = 20;

/** `/admin/cohorts/history` is coming; a cohort may not shadow it. */
const RESERVED_SLUGS = new Set([HISTORY_SEGMENT]);

export interface NewCohort {
  pathwaySlug: string;
  /** The catalogue's title for that slug; see `Cohort.pathwayTitle`. */
  pathwayTitle: string;
  title: string;
  startDate: string;
  endDate: string;
  capacityTotal: number;
  facultyIds: string[];
}

export function addCohort(input: NewCohort): Cohort {
  const slug = uniqueSlug(
    input.title,
    (s) => RESERVED_SLUGS.has(s) || cohorts.some((c) => c.slug === s),
    "cohort",
  );
  const cohort: Cohort = {
    id: crypto.randomUUID(),
    slug,
    title: input.title,
    pathwaySlug: input.pathwaySlug,
    pathwayTitle: input.pathwayTitle,
    startDate: input.startDate,
    endDate: input.endDate,
    capacityTotal: input.capacityTotal,
    // A cohort is created empty; nothing has enrolled yet.
    enrolled: 0,
    faculty: seedFaculty(input.facultyIds, new Date().toISOString().slice(0, 10)),
    published: false,
    createdAt: new Date().toISOString(),
  };
  cohorts.unshift(cohort);
  cohorts.length = Math.min(cohorts.length, MAX_FIXTURES);
  return cohort;
}

/* ------------------------------ Detail screen ----------------------------- */

const COUNTRIES = [
  ["NG", "Nigeria"], ["GH", "Ghana"], ["KE", "Kenya"], ["ZA", "South Africa"],
  ["UG", "Uganda"], ["TZ", "Tanzania"], ["RW", "Rwanda"], ["SN", "Senegal"],
] as const;

const ROSTER_NAMES = [
  "Gloria Yusuf", "Abubakar Yusuf", "Eliah Kiprop", "Amaka Obi", "Tunde Bakare",
  "Zanele Dlamini", "Kwame Mensah", "Fatima Bello", "Joseph Mwangi", "Chiamaka Eze",
  "Samuel Otieno", "Ngozi Adeyemi", "David Kamau", "Aisha Sow", "Peter Nkosi",
  "Blessing Okafor", "Ibrahim Diallo", "Grace Wanjiru", "Yusuf Sani", "Lerato Molefe",
];

const STATUS_CYCLE: LearnerProgressStatus[] = [
  "on-track", "completed", "behind", "at-risk", "on-track", "suspended", "on-track", "behind",
];

/**
 * Rosters are keyed BY COHORT, deliberately.
 *
 * The pathway fixtures once kept ONE module-level `LEARNERS` array shared by
 * every pathway, so removing someone removed them everywhere. Repeating that
 * here would make "remove from this cohort" mean "remove from all of them".
 * The ids are prefixed with the cohort id for the same reason. The pathway side
 * is `enrolments` now, one row per person per pathway, which is the shape to
 * copy when cohorts get their table.
 */
const ROSTERS = new Map<string, LearnerRow[]>();

function buildRoster(cohortId: string, count: number): LearnerRow[] {
  return Array.from({ length: count }, (_, i) => {
    const name = ROSTER_NAMES[i % ROSTER_NAMES.length];
    const [countryCode, countryName] = COUNTRIES[i % COUNTRIES.length];
    const handle = handleOf(name);
    return {
      id: `${cohortId}-L${i + 1}`,
      name,
      email: `${handle}@gmail.com`,
      countryCode,
      countryName,
      enrolledOn: "24-6-2026",
      // Spread across the bar without being random, so screenshots repeat.
      progress: (i * 17) % 101,
      homegroup: `Homegroup ${String.fromCharCode(65 + (i % 5))}`,
      status: STATUS_CYCLE[i % STATUS_CYCLE.length],
      githubHandle: handle,
      discordHandle: handle,
    };
  });
}

/**
 * A cohort's roster, built on first read from its own `enrolled` count so the
 * two can never disagree — the card saying 35/40 while the detail header says
 * 33 learners is precisely the contradiction the comp contains and the pathway
 * fixtures already shipped once.
 *
 * Built lazily and cached, rather than eagerly for all six, so a cohort with
 * `enrolled: 0` genuinely has an empty roster and the empty states are
 * reachable in a browser without editing this file.
 */
function rosterFor(cohortId: string): LearnerRow[] {
  const cached = ROSTERS.get(cohortId);
  if (cached) return cached;
  const cohort = cohorts.find((c) => c.id === cohortId);
  const roster = cohort ? buildRoster(cohortId, cohort.enrolled) : [];
  ROSTERS.set(cohortId, roster);
  return roster;
}

const PAGE_SIZE = 10;

function statsFor(cohort: Cohort, roster: LearnerRow[]): CohortStats {
  const completed = roster.filter((l) => l.status === "completed").length;
  return {
    totalLearners: roster.length,
    capacity: cohort.capacityTotal,
    completionRate: roster.length === 0 ? 0 : Math.round((completed / roster.length) * 100),
    dropoutRisk: roster.filter((l) => l.status === "at-risk" || l.status === "behind").length,
    suspendedLearners: roster.filter((l) => l.status === "suspended").length,
  };
}

export function getCohortDetail(idOrSlug: string, page = 1): CohortDetail | null {
  const cohort = getCohort(idOrSlug);
  if (!cohort) return null;
  const roster = rosterFor(cohort.id);
  const learnerPages = Math.max(1, Math.ceil(roster.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), learnerPages);
  return {
    cohort,
    stats: statsFor(cohort, roster),
    faculty: cohort.faculty,
    learners: roster.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    learnerTotal: roster.length,
    learnerPages,
  };
}

/** Page count without loading a page — the detail page needs it to clamp `?page=`. */
export function cohortLearnerPages(idOrSlug: string) {
  const cohort = getCohort(idOrSlug);
  if (!cohort) return 1;
  return Math.max(1, Math.ceil(rosterFor(cohort.id).length / PAGE_SIZE));
}

export function setCohortPublished(idOrSlug: string, published: boolean) {
  const cohort = cohorts.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
  if (cohort) cohort.published = published;
}

export function setCohortLearnerStatus(
  cohortId: string,
  learnerId: string,
  status: LearnerProgressStatus,
) {
  const learner = rosterFor(cohortId).find((l) => l.id === learnerId);
  if (learner) learner.status = status;
}

export function removeCohortLearners(cohortId: string, ids: readonly string[]) {
  const roster = rosterFor(cohortId);
  const drop = new Set(ids);
  const kept = roster.filter((l) => !drop.has(l.id));
  ROSTERS.set(cohortId, kept);
  const cohort = cohorts.find((c) => c.id === cohortId);
  if (cohort) cohort.enrolled = kept.length;
}

/** Selection order is the client's; the file's order is the table's. */
export function cohortLearnersForExport(cohortId: string, ids: readonly string[]) {
  const wanted = new Set(ids);
  return rosterFor(cohortId).filter((l) => wanted.has(l.id));
}

export function removeCohortFaculty(cohortId: string, personId: string) {
  const cohort = cohorts.find((c) => c.id === cohortId);
  if (cohort) cohort.faculty = cohort.faculty.filter((f) => f.id !== personId);
}
