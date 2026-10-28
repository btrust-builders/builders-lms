import type { LearnerPage } from "@/lib/types/learners";

/**
 * Shapes for the Groups admin screens, mapped from `/groups` in
 * `lib/api/groups.ts`.
 *
 * A group is a cohort's homegroup: a name, the cohort it belongs to, a seat
 * count, an optional Discord channel, and a membership — which is
 * `enrolments.group_id`, one column, so a learner is in at most one group per
 * cohort by construction.
 */
export interface Group {
  id: string;
  /** URL segment, minted from cohort title + name, so five "Homegroup A"s do not collide. */
  slug: string;
  /** "Homegroup A". Unique within its cohort, case-insensitively. */
  name: string;
  cohortId: string;
  /** The member pill's denominator. */
  capacity: number;
  /** null is a drawn state — the card's unlinked variant. Stored without "#". */
  discordChannel: string | null;
  createdAt: string;
}

/** Enough of a member to draw an avatar: initials need a name, React needs a key. */
export interface GroupMemberRef {
  /** The enrolment id. */
  id: string;
  name: string;
}

/**
 * What the list endpoint returns — `CohortGroupResponse`, assigned without a
 * mapper — the record plus the joins the card prints.
 * `memberCount` is counted from membership, never stored; `members` is capped
 * to what the avatar row draws.
 */
export interface GroupRow extends Group {
  cohortTitle: string;
  /** The `?cohort=` value the index filters its tab by. */
  cohortSlug: string;
  /** For suspend, which goes through the pathway's enrolment endpoint. */
  pathwaySlug: string;
  pathwayTitle: string;
  memberCount: number;
  /** The members' mean progress, 0–100 — the faculty card's "Group progress". */
  averageProgress: number;
  members: GroupMemberRef[];
}

/** The detail page: the group plus one page of its members. */
export interface GroupDetail {
  group: GroupRow;
  roster: LearnerPage;
}
