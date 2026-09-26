/**
 * Shapes for the admin screens, written as the API responses they will become.
 *
 * They live here rather than in lib/mock/admin.ts so that the fixture module is
 * deletable in one commit: components import their types from this file and
 * their data from wherever it comes from that week.
 */

export type UserStatus = "active" | "inactive" | "at-risk";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  /** ISO 3166-1 alpha-2, as stored in `users.country`. */
  countryCode: string;
  countryName: string;
  /** Display label for the role pill, e.g. "Learner - Self-paced". */
  roleLabel: string;
  pathway: string | null;
  status: UserStatus;
  avatarUrl: string | null;
}

export interface UsersDirectory {
  total: number;
  totalPages: number;
  users: AdminUser[];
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
