import { pathwayLabel, type PathwaySlug } from "@/lib/data/pathways";
import { facultyOptionsByIds } from "@/lib/data/faculty";
import { uniqueSlug } from "@/lib/mock/slug";
import { cohortStatus } from "@/lib/cohort-display";
import type { Cohort, CohortRow } from "@/lib/types/cohorts";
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
 * Same two caveats as lib/mock/pathways.ts. This is process memory: it resets
 * on restart, and an HMR reload of this module in dev drops whatever you just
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
    handle: f.name.toLowerCase().replace(/\s+/g, ""),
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

/** The grid, newest first, joined with the pathway title the card prints. */
export function cohortRows(): CohortRow[] {
  return [...cohorts]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((cohort) => ({ ...cohort, pathwayTitle: pathwayLabel(cohort.pathwaySlug) }));
}

/**
 * A function, not a module-scope const: `cohorts` is mutated by `addCohort`,
 * and a const evaluated at import would report six forever over a grid of
 * seven. Same reason as `pathwayCounts()`.
 */
export function cohortCounts() {
  const rows = cohortRows();
  return {
    cohorts: rows.length,
    pathways: new Set(rows.map((r) => r.pathwaySlug)).size,
    live: rows.filter((r) => cohortStatus(r) === "live").length,
  };
}

/** Matches on id or slug, as `getPathwayDetail` does. */
export function getCohort(idOrSlug: string): CohortRow | null {
  const hit = cohorts.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
  return hit ? { ...hit, pathwayTitle: pathwayLabel(hit.pathwaySlug) } : null;
}

/* -------------------------------- Mutators -------------------------------- */

const MAX_FIXTURES = 20;

/** `/admin/cohorts/history` is coming; a cohort may not shadow it. */
const RESERVED_SLUGS = new Set([HISTORY_SEGMENT]);

export interface NewCohort {
  pathwaySlug: string;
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
