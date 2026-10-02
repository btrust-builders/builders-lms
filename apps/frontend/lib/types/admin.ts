/**
 * Shapes for the admin directory and dashboard screens, mapped from the API.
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

/** One bar of Students Distribution by Pathway: enrolments, and their share. */
export interface PathwayDistribution {
  slug: string;
  title: string;
  learners: number;
  /** Share of every enrolment, 0-100 — derived, never stored. */
  percent: number;
}

/**
 * `Notice` moved to `lib/types/notices.ts` when notices got their own page,
 * and `NoticeKind` is now derived from `NOTICE_TYPES` in
 * `lib/validation/admin-options.ts` rather than written out a second time.
 */
