import type { LearnerRow } from "@/lib/types/learners";

/**
 * Shapes for the Groups admin screens, written as the API responses they will
 * become. Kept out of lib/mock/groups.ts so the fixtures stay deletable in one
 * commit, matching lib/types/cohorts.ts.
 *
 * A group is an intake's study group: a name, the cohort it belongs to, a seat
 * count, an optional Discord channel, and a membership. That is what the design
 * draws and nothing more.
 */
export interface Group {
  id: string;
  /** URL segment. Cohort-scoped, so five "Homegroup A"s do not collide. */
  slug: string;
  /**
   * "Homegroup A". A name, not a title — it is the value joined against
   * `LearnerRow.homegroup`, which names a group rather than titling one. The
   * modal's field is labelled "Title" because the comp labels it that.
   */
  name: string;
  /**
   * References `Cohort.id`, not its slug — the one deliberate divergence from
   * `Cohort.pathwaySlug`'s "a title is not a key". `lib/mock/cohorts.ts` keys
   * its rosters by cohort id, and membership joins group -> roster on exactly
   * that key; two keys into one record is how a join drifts. The URL still
   * carries the slug, because `getCohort` resolves either.
   */
  cohortId: string;
  /** The member pill's denominator. */
  capacity: number;
  /** null is a drawn state — the card's unlinked variant. Stored without "#". */
  discordChannel: string | null;
  createdAt: string;
}

/** Enough of a member to draw an avatar: initials need a name, React needs a key. */
export interface GroupMemberRef {
  id: string;
  name: string;
}

/**
 * What a list endpoint returns: the record plus the joins the card prints.
 *
 * `memberCount` is derived from membership and never stored — the rule
 * `lib/types/cohorts.ts` states, and the reason the pathway fixtures once
 * claimed one level on the index and another on the detail. Note the asymmetry
 * with `Cohort.enrolled`, which is not an oversight: a cohort's roster is
 * fabricated *from* `enrolled`, so that number is the seed input, whereas a
 * group's membership is itself the source of truth.
 *
 * `members` is capped to what the avatar row draws. `CohortRow` inlines its
 * whole faculty array, but faculty are capped at ten by schema and a group's
 * roster is not.
 */
export interface GroupRow extends Group {
  cohortTitle: string;
  /** The `?cohort=` value for the index's tab bar. */
  cohortSlug: string;
  pathwayTitle: string;
  memberCount: number;
  members: GroupMemberRef[];
}

/** What the detail endpoint returns. Counts derive from membership, as above. */
export interface GroupDetail {
  group: GroupRow;
  /** The current page of the roster. */
  members: LearnerRow[];
  memberTotal: number;
  memberPages: number;
}
