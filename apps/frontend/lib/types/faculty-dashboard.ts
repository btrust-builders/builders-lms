/**
 * One row of the faculty dashboard's leaderboard — its one FIXTURE
 * (`FACULTY_LEADERBOARD` in lib/mock/faculty.ts): it ranks learners by a score
 * no rule defines yet. The rest of the dashboard is read from `/faculty/…`.
 */
export interface LeaderboardEntry {
  id: string;
  name: string;
  /** Percent, 0-100. */
  score: number;
}
