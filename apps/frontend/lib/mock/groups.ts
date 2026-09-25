import { pathwayLabel } from "@/lib/data/pathways";
import { cohortRoster, cohorts, getCohort } from "@/lib/mock/cohorts";
import { uniqueSlug } from "@/lib/mock/slug";
import type { Group, GroupMemberRef, GroupRow } from "@/lib/types/groups";
import type { LearnerRow } from "@/lib/types/learners";
import { MAX_GROUP_AVATARS, NEW_SEGMENT } from "@/lib/validation/group-options";

/**
 * MOCK DATA for the Groups screens. None of this is real.
 *
 * There is no `groups` table and no `group_members` — `apps/backend/src/routes/`
 * exposes only `/health` and `/auth/*`. So the screens run off this module,
 * shaped as the API responses they will become:
 *
 *     const rows = groupRows(cohortId);                          // today
 *     const rows = await serverFetch<GroupRow[]>(                // later
 *       `/admin/groups?cohort=${cohortId}`, { token });
 *
 * Same caveats as lib/mock/cohorts.ts: process memory, resets on restart, and
 * an HMR reload of this module drops whatever was just created.
 *
 * ---------------------------------------------------------------------------
 * MEMBERSHIP, WHICH IS THE WHOLE DESIGN
 *
 * `MEMBERS` holds learner **ids**, not `LearnerRow` copies. `removeCohortLearners`
 * already rebuilds a cohort's roster in place; if this map held copies, a
 * learner removed from the cohort would go on rendering in their group forever
 * — a ghost with a progress bar. A dangling id resolves to nothing and the
 * group heals itself.
 *
 * It is seeded lazily per cohort by BUCKETING THAT COHORT'S ROSTER on the
 * `homegroup` string `buildRoster` already writes. The direction matters. The
 * obvious reading — have this module write `homegroup` onto the roster at seed
 * time — is wrong twice over: it is an import cycle, and it is an ordering
 * hazard where visiting /admin/cohorts/[id] before /admin/groups in a fresh
 * process shows one partition while the group cards show another. Seeding
 * *from* the existing partition means the cohort detail is right before this
 * module loads and still right afterwards.
 *
 * THE INVARIANT THAT HOLDS IT TOGETHER: every seed's capacity is >= its bucket
 * size. A seed that truncated its bucket would leave learners carrying that
 * group's name on the cohort detail while the group itself excluded them, and
 * the two screens would disagree again.
 *
 * Membership is EXCLUSIVE. That is not a preference — `LearnerRow.homegroup` is
 * a single string, so a learner is in at most one group by construction.
 * ---------------------------------------------------------------------------
 */

const RESERVED_SLUGS = new Set([NEW_SEGMENT]);

const MEMBERS = new Map<string /* groupId */, string[] /* learnerId */>();
const SEEDED = new Set<string /* cohortId */>();

interface Seed {
  /** Matched against the cohort fixture's titles, so the two cannot drift. */
  cohortTitle: string;
  name: string;
  capacity: number;
  discordChannel: string | null;
}

/**
 * Eleven groups across five of the six cohorts, chosen so every drawn state is
 * reachable in a browser without editing this file:
 *
 * - MB - Cohort 1 reproduces the comp exactly — five cards, Homegroup A-E.
 * - LC - Cohort 3's Homegroup A is the comp's literal "3/5 members" pill.
 * - Linked and unlinked Discord both appear.
 * - MB's seven-member groups overflow the five-avatar row.
 * - SB - Cohort 1 has no learners, so its group draws an empty avatar row.
 * - OS - Cohort 1 gets no groups at all — the per-tab empty state.
 *
 * `buildRoster` partitions by `i % 5`, so the bucket sizes are MB 7/7/7/7/7,
 * BC 8/8, RB 5, LC 3/3, SB 0. Every capacity below is >= its bucket.
 */
const SEEDS: Seed[] = [
  { cohortTitle: "MB - Cohort 1", name: "Homegroup A", capacity: 7, discordChannel: "mb-cohort1-a" },
  { cohortTitle: "MB - Cohort 1", name: "Homegroup B", capacity: 8, discordChannel: "mb-cohort1-b" },
  { cohortTitle: "MB - Cohort 1", name: "Homegroup C", capacity: 10, discordChannel: null },
  { cohortTitle: "MB - Cohort 1", name: "Homegroup D", capacity: 8, discordChannel: "mb-cohort1-d" },
  { cohortTitle: "MB - Cohort 1", name: "Homegroup E", capacity: 7, discordChannel: null },
  { cohortTitle: "BC - Cohort 2", name: "Homegroup A", capacity: 8, discordChannel: "bc-cohort2-a" },
  { cohortTitle: "BC - Cohort 2", name: "Homegroup B", capacity: 12, discordChannel: null },
  { cohortTitle: "RB - Cohort 1", name: "Homegroup A", capacity: 6, discordChannel: null },
  { cohortTitle: "LC - Cohort 3", name: "Homegroup A", capacity: 5, discordChannel: "lc-cohort3-a" },
  { cohortTitle: "LC - Cohort 3", name: "Homegroup B", capacity: 3, discordChannel: null },
  { cohortTitle: "SB - Cohort 1", name: "Homegroup A", capacity: 5, discordChannel: null },
];

const cohortByTitle = (title: string) => cohorts.find((c) => c.title === title);

/**
 * One derivation for seeded and created groups alike. `taken` is a parameter
 * because the seeds cannot consult `groups` — they are what builds it, and
 * reading it from inside its own initialiser is a temporal dead zone.
 */
const groupSlug = (cohortTitle: string, name: string, taken: (slug: string) => boolean) =>
  uniqueSlug(`${cohortTitle} ${name}`, (slug) => RESERVED_SLUGS.has(slug) || taken(slug), "group");

/** Slugs minted so far while the seed array is still being built. */
const seededSlugs = new Set<string>();

function seedSlug(cohortTitle: string, name: string) {
  const slug = groupSlug(cohortTitle, name, (s) => seededSlugs.has(s));
  seededSlugs.add(slug);
  return slug;
}

export const groups: Group[] = SEEDS.flatMap((seed, index) => {
  const cohort = cohortByTitle(seed.cohortTitle);
  if (!cohort) return [];
  return [
    {
      id: `g${index + 1}`,
      // Cohort-scoped, and minted the same way `addGroup` mints one, so a
      // seeded slug and a created slug read alike: five groups called
      // "Homegroup A" would otherwise collide into homegroup-a-2..-5, URLs
      // that read like nothing.
      slug: seedSlug(cohort.title, seed.name),
      name: seed.name,
      cohortId: cohort.id,
      capacity: seed.capacity,
      discordChannel: seed.discordChannel,
      // Descending, so the grid reads in SEEDS order under the newest-first sort.
      createdAt: `2026-09-${String(SEEDS.length - index).padStart(2, "0")}T09:00:00.000Z`,
    },
  ];
});

/* ------------------------------- Membership ------------------------------- */

function ensureMembers(cohortId: string) {
  if (SEEDED.has(cohortId)) return;
  SEEDED.add(cohortId);
  const roster = cohortRoster(cohortId);
  const claimed = new Set<string>();
  for (const group of groups) {
    if (group.cohortId !== cohortId || MEMBERS.has(group.id)) continue;
    const ids = roster.filter((l) => l.homegroup === group.name).map((l) => l.id);
    MEMBERS.set(group.id, ids);
    for (const id of ids) claimed.add(id);
  }
  // `buildRoster` labels every learner "Homegroup A".."E", but only some of
  // those buckets are seeded as real groups — the rest are the unassigned
  // learners Auto-generate exists to place. Clearing their label is what keeps
  // the two screens honest: a learner in no group must not claim one, or the
  // cohort detail shows a Homegroup that the Groups index cannot show a card
  // for. This is the one place the string is authoritative; from here on
  // membership is.
  for (const learner of roster) {
    if (!claimed.has(learner.id)) learner.homegroup = "";
  }
}

/**
 * Seed membership for every cohort.
 *
 * Exported for the *cohort detail page*, which renders a Homegroup column that
 * this module owns. Without it, visiting that page in a fresh process before
 * ever opening /admin/groups would show `buildRoster`'s raw A..E partition,
 * including labels for buckets no group was seeded for — the two screens
 * disagreeing, which is the whole thing this design exists to prevent.
 *
 * It is called from the page rather than from `lib/mock/cohorts.ts` on purpose:
 * the fixture dependency stays one-directional, groups -> cohorts, and only the
 * screen that renders the column takes on knowing where the column comes from.
 */
export function ensureGroupsSeeded() {
  for (const cohort of cohorts) ensureMembers(cohort.id);
}

export function groupMemberIds(groupId: string): string[] {
  const group = groups.find((g) => g.id === groupId);
  if (!group) return [];
  ensureMembers(group.cohortId);
  return MEMBERS.get(group.id) ?? [];
}

/** Resolve ids back to learners, dropping any the cohort no longer has. */
export function groupMembers(groupId: string): LearnerRow[] {
  const group = groups.find((g) => g.id === groupId);
  if (!group) return [];
  const wanted = new Set(groupMemberIds(groupId));
  return cohortRoster(group.cohortId).filter((l) => wanted.has(l.id));
}

export function groupMemberCount(groupId: string) {
  return groupMembers(groupId).length;
}

/** Everyone on the cohort's roster who is not yet in one of its groups. */
export function unassignedLearners(cohortId: string): LearnerRow[] {
  ensureMembers(cohortId);
  const taken = new Set<string>();
  for (const g of groups) {
    if (g.cohortId !== cohortId) continue;
    for (const id of MEMBERS.get(g.id) ?? []) taken.add(id);
  }
  return cohortRoster(cohortId).filter((l) => !taken.has(l.id));
}

/**
 * The single writer. Claims `learnerIds` for `group`, strips them out of every
 * other group in the same cohort (membership is exclusive), and writes the
 * denormalised `homegroup` string the cohort screens render.
 */
export function assignMembers(group: Group, learnerIds: readonly string[]) {
  ensureMembers(group.cohortId);
  const claimed = new Set(learnerIds);
  for (const other of groups) {
    if (other.cohortId !== group.cohortId || other.id === group.id) continue;
    MEMBERS.set(other.id, (MEMBERS.get(other.id) ?? []).filter((id) => !claimed.has(id)));
  }
  MEMBERS.set(group.id, [...learnerIds]);
  for (const learner of cohortRoster(group.cohortId)) {
    if (claimed.has(learner.id)) learner.homegroup = group.name;
  }
}

/* -------------------------------- Read path ------------------------------- */

type JoinedCohort = NonNullable<ReturnType<typeof getCohort>>;

/** Takes the cohort so the list path can join once instead of per row. */
function toRow(group: Group, cohort: JoinedCohort): GroupRow {
  const members = groupMembers(group.id);
  return {
    ...group,
    cohortTitle: cohort.title,
    cohortSlug: cohort.slug,
    pathwayTitle: pathwayLabel(cohort.pathwaySlug),
    memberCount: members.length,
    members: members
      .slice(0, MAX_GROUP_AVATARS)
      .map((l): GroupMemberRef => ({ id: l.id, name: l.name })),
  };
}

/** The grid, newest first, optionally scoped to one cohort. */
export function groupRows(cohortId?: string): GroupRow[] {
  // One join for the whole list — an N+1 in a fixture is still the shape the
  // real endpoint must not have.
  const byId = new Map(cohorts.map((c) => [c.id, getCohort(c.id)] as const));
  return [...groups]
    .filter((g) => !cohortId || g.cohortId === cohortId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .flatMap((g) => {
      const cohort = byId.get(g.cohortId);
      return cohort ? [toRow(g, cohort)] : [];
    });
}

/**
 * Takes the rows so the header badge scopes to the selected tab — a global
 * count sitting over a filtered grid is its own small lie. A function, not a
 * const, because `groups` is mutated; the `pathwayCounts()` lesson.
 */
export function groupCounts(rows: GroupRow[] = groupRows()) {
  return { groups: rows.length, cohorts: new Set(rows.map((r) => r.cohortId)).size };
}

export function getGroup(idOrSlug: string): GroupRow | null {
  const hit = groups.find((g) => g.id === idOrSlug || g.slug === idOrSlug);
  if (!hit) return null;
  const cohort = getCohort(hit.cohortId);
  return cohort ? toRow(hit, cohort) : null;
}

/* -------------------------------- Mutators -------------------------------- */

/** Pass 2's all-cohorts run can create ~23 in one click, so the cap is roomy. */
const MAX_FIXTURES = 60;

export interface NewGroup {
  name: string;
  cohortId: string;
  capacity: number;
  discordChannel: string | null;
  learnerIds: readonly string[];
}

export function addGroup(input: NewGroup): Group | null {
  const cohort = getCohort(input.cohortId);
  if (!cohort) return null;
  // BEFORE the new group exists. ensureMembers buckets every group of this
  // cohort that has no entry yet, so a group named "Homegroup A" added first
  // would be bucketed and silently inherit the existing one's learners.
  ensureMembers(cohort.id);
  const group: Group = {
    id: crypto.randomUUID(),
    slug: groupSlug(cohort.title, input.name, (s) => groups.some((g) => g.slug === s)),
    name: input.name,
    cohortId: cohort.id,
    capacity: input.capacity,
    discordChannel: input.discordChannel,
    createdAt: new Date().toISOString(),
  };
  groups.unshift(group);
  if (groups.length > MAX_FIXTURES) {
    for (const dropped of groups.splice(MAX_FIXTURES)) MEMBERS.delete(dropped.id);
  }
  // Unconditionally, even when empty — a group with no entry is a group the
  // lazy bucketing path would still claim.
  MEMBERS.set(group.id, []);
  if (input.learnerIds.length > 0) assignMembers(group, input.learnerIds);
  return group;
}
