import type { DraftBreakout } from "@/lib/session-draft-store";

/**
 * Dealing learners into breakout groups — the Breakout Groups step's
 * Generate, Use existing homegroups and Shuffle. Pure apart from the random
 * order, which comes from `crypto` so every press is a real reshuffle.
 */

/** "A", "B" … "Z", "AA" — mirrors `group_letter` in `models/group.rs`. */
function groupLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    n -= 1;
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26);
  }
  return out;
}

/** "Homegroup A" — mirrors `group_name`, and what the comp's preview prints. */
const groupName = (index: number) => `Homegroup ${groupLetter(index)}`;

/** A Fisher–Yates shuffle into a new array. */
function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const [random] = crypto.getRandomValues(new Uint32Array(1));
    const j = random % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The i-th facilitator, round-robin, or none when the cohort has no faculty. */
const facilitatorAt = (faculty: readonly string[], i: number) =>
  faculty.length > 0 ? faculty[i % faculty.length] : null;

/**
 * Auto-generate (Figma 13728:177846): `count` groups named A, B, C…, the
 * learners dealt into them in a random order, and the cohort's faculty dealt
 * round-robin as facilitators.
 */
export function dealGroups(
  learners: readonly string[],
  count: number,
  faculty: readonly string[],
): DraftBreakout[] {
  const groups: DraftBreakout[] = Array.from({ length: count }, (_, i) => ({
    id: crypto.randomUUID(),
    name: groupName(i),
    homegroupId: null,
    facilitatorId: facilitatorAt(faculty, i),
    members: [],
  }));
  shuffled(learners).forEach((learner, i) => groups[i % count].members.push(learner));
  return groups;
}

/**
 * Use existing homegroups (Figma 13728:181162): one group per homegroup with
 * any of the session's learners in it, facilitators dealt round-robin.
 */
export function homegroupGroups(
  homegroups: readonly { id: string; name: string }[],
  learners: readonly { enrolmentId: string; groupId: string | null }[],
  faculty: readonly string[],
): DraftBreakout[] {
  return homegroups
    .map((group) => ({
      group,
      members: learners.filter((l) => l.groupId === group.id).map((l) => l.enrolmentId),
    }))
    .filter(({ members }) => members.length > 0)
    .map(({ group, members }, i) => ({
      id: crypto.randomUUID(),
      name: group.name,
      homegroupId: group.id,
      facilitatorId: facilitatorAt(faculty, i),
      members,
    }));
}

/**
 * Shuffle Members: every member re-dealt at random across the same groups,
 * keeping their names and facilitators. The groups no longer match a
 * homegroup's members, so they stop pointing at one.
 */
export function shuffleMembers(groups: readonly DraftBreakout[]): DraftBreakout[] {
  const pool = shuffled(groups.flatMap((group) => group.members));
  const next = groups.map((group) => ({ ...group, homegroupId: null, members: [] as string[] }));
  pool.forEach((member, i) => next[i % next.length].members.push(member));
  return next;
}
