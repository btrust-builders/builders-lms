/**
 * The faculty dashboard's FIXTURES — the parts with no data behind them yet:
 * submissions (the review queue and its count) and scores (the leaderboard).
 * The cohort card, its figures, the homegroups and the cohort badges are read
 * from `/faculty/cohorts` (lib/api/faculty.ts); notices from their own reader.
 */
export interface FacultyFixtures {
  /** Submissions awaiting this faculty member's review. */
  pendingReviews: number;
  reviewQueue: ReviewQueueItem[];
  leaderboard: LeaderboardEntry[];
}

export interface ReviewQueueItem {
  id: string;
  title: string;
  learner: string;
  country: string;
  /** An ISO instant; the label is `relativeAge()`'s, so it ages. */
  submittedAt: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  /** Percent, 0-100. */
  score: number;
}
