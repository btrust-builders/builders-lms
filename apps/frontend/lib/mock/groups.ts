import { pathwayLabel } from "@/lib/data/pathways";
import { cohortRoster, cohorts, getCohort } from "@/lib/mock/cohorts";
import { uniqueSlug } from "@/lib/mock/slug";
import type { Group, GroupDetail, GroupMemberRef, GroupRow } from "@/lib/types/groups";
import type { LearnerRow } from "@/lib/types/learners";
import { groupName } from "@/lib/group-display";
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

/* ------------------------------ Detail screen ----------------------------- */

const PAGE_SIZE = 10;

export function groupMemberPages(idOrSlug: string) {
  const group = groups.find((g) => g.id === idOrSlug || g.slug === idOrSlug);
  if (!group) return 1;
  return Math.max(1, Math.ceil(groupMemberCount(group.id) / PAGE_SIZE));
}

export function getGroupDetail(idOrSlug: string, page = 1): GroupDetail | null {
  const row = getGroup(idOrSlug);
  if (!row) return null;
  const members = groupMembers(row.id);
  const memberPages = Math.max(1, Math.ceil(members.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), memberPages);
  return {
    group: row,
    members: members.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    memberTotal: members.length,
    memberPages,
  };
}

export function setGroupMemberStatus(
  groupId: string,
  learnerId: string,
  status: LearnerRow["status"],
) {
  const learner = groupMembers(groupId).find((l) => l.id === learnerId);
  if (learner) learner.status = status;
}

/** Removing from a group leaves the learner enrolled in their cohort. */
export function removeGroupMember(groupId: string, learnerId: string) {
  const group = groups.find((g) => g.id === groupId);
  if (!group) return;
  MEMBERS.set(group.id, groupMemberIds(group.id).filter((id) => id !== learnerId));
  const learner = cohortRoster(group.cohortId).find((l) => l.id === learnerId);
  if (learner) learner.homegroup = "";
}

/**
 * Deletes the group and hands its members back to the cohort, ungrouped.
 *
 * Clearing `homegroup` first is what makes Delete safe to wire at all: without
 * it every member would be left labelled for a group that no longer exists,
 * which is the stranding that keeps the cohort's Archive button disabled.
 */
export function deleteGroup(idOrSlug: string) {
  const index = groups.findIndex((g) => g.id === idOrSlug || g.slug === idOrSlug);
  if (index === -1) return false;
  const [group] = groups.splice(index, 1);
  const ids = new Set(MEMBERS.get(group.id) ?? []);
  MEMBERS.delete(group.id);
  for (const learner of cohortRoster(group.cohortId)) {
    if (ids.has(learner.id)) learner.homegroup = "";
  }
  return true;
}

/**
 * Deterministic shuffle. `Math.random()` would make the page unscreenshottable
 * twice and every diff meaningless; mulberry32 seeded from the cohort gives the
 * same deal every time for the same inputs.
 */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  let a = seed >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export interface AutoGenerateResult {
  created: Group[];
  assigned: number;
  /** Set when there was nothing to place. */
  reason?: "no-cohort" | "all-assigned" | "at-capacity";
}

/**
 * ADDITIVE ONLY, and that is what makes an unbounded bulk write acceptable.
 *
 * It groups the learners who are not in a group yet and never touches one that
 * exists, so the worst outcome is some new records — each individually
 * deletable, and deleting one hands its members back. Wipe-and-regroup and
 * "fill the spare seats in existing groups" were both considered and rejected:
 * each mutates curated data with no confirmation, and neither is drawn.
 *
 * Names continue from the cohort's existing groups — A..E present means the
 * next is F — so a letter is never reused and nothing is renumbered.
 *
 * Learners are dealt round-robin rather than chunked. Chunking 41 at capacity 5
 * gives eight groups of five and one of one; dealing gives five of five and
 * four of four, and a group of one is not a group.
 */
export function autoGenerateForCohort(
  cohortId: string,
  capacity: number,
  discordBase: string | null,
): AutoGenerateResult {
  const cohort = getCohort(cohortId);
  if (!cohort) return { created: [], assigned: 0, reason: "no-cohort" };

  const pending = unassignedLearners(cohort.id);
  if (pending.length === 0) return { created: [], assigned: 0, reason: "all-assigned" };

  const taken = new Set(
    groups.filter((g) => g.cohortId === cohort.id).map((g) => g.name.toLowerCase()),
  );
  const room = Math.max(0, MAX_FIXTURES - groups.length);
  const wanted = Math.ceil(pending.length / capacity);
  const count = Math.min(wanted, room);
  if (count === 0) return { created: [], assigned: 0, reason: "at-capacity" };

  // The first UNUSED name, not the nth. Counting works only while the letters
  // are contiguous: delete C from A-E and four groups remain, so the count
  // would name the next one "Homegroup E" — which already exists. Two groups
  // with one name is unfixable downstream, because `homegroup` is that name.
  // Filling a gap left by a delete is fine; the group is gone.
  let next = 0;
  const created: Group[] = [];
  for (let i = 0; i < count; i++) {
    while (taken.has(groupName(next).toLowerCase())) next += 1;
    const name = groupName(next);
    taken.add(name.toLowerCase());
    const group = addGroup({
      name,
      cohortId: cohort.id,
      capacity,
      // One field, many groups: the channel is treated as a base and each
      // group takes its own letter. The comp's own placeholder ends in the
      // first group's letter, and there is no per-group edit surface, so a
      // value landing only on the first would be a dead end.
      discordChannel: discordBase ? `${discordBase}-${name.split(" ")[1].toLowerCase()}` : null,
      learnerIds: [],
    });
    if (group) created.push(group);
  }
  if (created.length === 0) return { created: [], assigned: 0, reason: "at-capacity" };

  const deal: string[][] = created.map(() => []);
  shuffled(pending, hash(cohort.id) ^ taken.size).forEach((learner, i) => {
    if (i < created.length * capacity) deal[i % created.length].push(learner.id);
  });
  created.forEach((group, i) => assignMembers(group, deal[i]));

  return { created, assigned: deal.reduce((n, ids) => n + ids.length, 0) };
}

/** The same run across every cohort that has anyone waiting. */
export function autoGenerateForAllCohorts(capacity: number): AutoGenerateResult & { cohorts: number } {
  const created: Group[] = [];
  let assigned = 0;
  let touched = 0;
  for (const cohort of cohorts) {
    const result = autoGenerateForCohort(cohort.id, capacity, null);
    if (result.created.length === 0) continue;
    touched += 1;
    created.push(...result.created);
    assigned += result.assigned;
  }
  return {
    created,
    assigned,
    cohorts: touched,
    reason: created.length === 0 ? "all-assigned" : undefined,
  };
}
