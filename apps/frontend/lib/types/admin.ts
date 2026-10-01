/**
 * Shapes for the admin screens, written as the API responses they will become.
 *
 * They live here rather than in lib/mock/admin.ts so that the fixture module is
 * deletable in one commit: components import their types from this file and
 * their data from wherever it comes from that week.
 */

import type { UserRole, UserStatus } from "@/lib/validation/admin-options";
import type { EngagementMode } from "@/lib/validation/pathway-options";

/**
 * One row of the user directory, mapped from `DirectoryUserResponse` in
 * `lib/api/users.ts`. Not to be confused with the backend's `AdminUser`
 * extractor, which is a gate, not a row.
 */
export interface AdminUser {
  id: string;
  name: string;
  email: string;
  /** ISO 3166-1 alpha-2, as stored in `users.country`. */
  countryCode: string;
  countryName: string;
  /**
   * The highest-ranked stored role and, for a learner on exactly one mode,
   * that mode. The pill's label and colour are both composed from these at
   * render, so a renamed label cannot repaint a pill.
   */
  role: UserRole | null;
  mode: EngagementMode | null;
  /** "Mastering Bitcoin", or "Mastering Bitcoin +1" for someone on two. */
  pathway: string | null;
  status: UserStatus;
}

export interface PathwayDistribution {
  pathway: string;
  learners: number;
  percent: number;
}

export type PendingActionKind = "Flagged" | "Review" | "Applications";

export interface PendingAction {
  id: string;
  title: string;
  kind: PendingActionKind;
  meta: string;
  age: string;
  actionLabel: string;
}

/**
 * `Notice` moved to `lib/types/notices.ts` when notices got their own page,
 * and `NoticeKind` is now derived from `NOTICE_TYPES` in
 * `lib/validation/admin-options.ts` rather than written out a second time.
 */
