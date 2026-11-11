import "server-only";
import type { LeaderboardEntry } from "@/lib/types/faculty-dashboard";

/**
 * FIXTURES — the faculty dashboard's one part with no data behind it: the
 * leaderboard. Its scores would rank learners across assignments, and no rule
 * for that ranking is defined yet. Everything else on the dashboard is real,
 * from `/faculty/…` (lib/api/faculty.ts). Server-only: nothing here should
 * reach a client chunk.
 */
export const FACULTY_LEADERBOARD: LeaderboardEntry[] = [
  { id: "fx-lb-1", name: "Gloria Yusuf", score: 88 },
  { id: "fx-lb-2", name: "Kofi Appiah", score: 77 },
  { id: "fx-lb-3", name: "Fatima Diallo", score: 71 },
];
