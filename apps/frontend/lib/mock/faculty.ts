import "server-only";
import { cache } from "react";
import type { NoticeList } from "@/lib/api/notices";
import type { FacultyFixtures } from "@/lib/types/faculty-dashboard";

/**
 * FIXTURES — the faculty dashboard's parts that have no data behind them:
 * submissions (the review queue and its count), scores (the leaderboard) and
 * notices (faculty cannot read `GET /notices` yet). Cohorts, their figures
 * and their homegroups are real now, from `/faculty/…` (lib/api/faculty.ts).
 *
 * Copy follows the comp (Figma 13728:147419) with two corrections: "Excercise"
 * is spelled properly, and the ages are real instants run through
 * `relativeAge()` rather than strings — which also retires the comp's
 * "3 day ago". Every date is computed per call from `now`, so the queue keeps
 * its shape whatever day the page is opened. Server-only: nothing here should
 * reach a client chunk.
 */
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const ago = (now: Date, ms: number) => new Date(now.getTime() - ms).toISOString();

/** React-`cache`d per request, like the API readers it stands in for. */
export const getFacultyFixtures = cache(async function getFacultyFixtures(
  now: Date = new Date(),
): Promise<FacultyFixtures> {
  return {
    // Not the comp's 20: beside a real 20-learner roster that reads as
    // "100% of all students", which no fixture should claim.
    pendingReviews: 8,
    reviewQueue: [
      { id: "fx-sub-1", title: "Exercise PR: The Bitcoin Network & Consensus", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 12 * HOUR) },
      { id: "fx-sub-2", title: "Mining & Proof of Work", learner: "Michael Eze", country: "Ghana", submittedAt: ago(now, 1 * DAY) },
      { id: "fx-sub-3", title: "Bitcoin Script & Opcodes", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 2 * DAY) },
      { id: "fx-sub-4", title: "Bitcoin Addresses & Transactions", learner: "Michael Eze", country: "Kenya", submittedAt: ago(now, 3 * DAY) },
      { id: "fx-sub-5", title: "Lightning Network Basics", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 10 * DAY) },
    ],
    leaderboard: [
      { id: "fx-lb-1", name: "Gloria Yusuf", score: 88 },
      { id: "fx-lb-2", name: "Kofi Appiah", score: 77 },
      { id: "fx-lb-3", name: "Fatima Diallo", score: 71 },
    ],
  };
});

/**
 * The notices a faculty member sees, shaped as `listNotices()` returns them so
 * the swap is to that reader once `GET /notices` admits faculty. Read by
 * the dashboard card and by the sidebar badge on every faculty page, which is
 * why it is not part of the dashboard document.
 */
export const getFacultyNotices = cache(async function getFacultyNotices(
  now: Date = new Date(),
): Promise<NoticeList> {
  const notices: NoticeList["notices"] = [
    {
      id: "fx-notice-1",
      kind: "Announcement",
      createdAt: ago(now, 2 * DAY),
      title: "Bitcoin Seminar #24 Scheduled",
      body: "Join us this Friday as we review recent PRs in Bitcoin Core and discuss BIP324 updates. Prepare your questions!",
      audience: ["All users"],
    },
    {
      id: "fx-notice-2",
      kind: "Deadline",
      createdAt: ago(now, 7 * DAY),
      title: "Week 4 Exercise Submission Due",
      body: "A reminder for the Live Cohort students: your raw transaction scripting scripts must be submitted by Monday 12:00 UTC.",
      audience: ["Learner - Live cohort"],
    },
    {
      id: "fx-notice-3",
      kind: "Resources",
      createdAt: ago(now, 10 * DAY),
      title: "Updated bitcoin-cli Reference Guide",
      body: "We've added a cheat sheet for transaction encoding commands to the CLI resources page.",
      audience: ["All users"],
    },
  ];
  // Derived, not drawn: the comp's "5" counts nothing in this fixture.
  const recent = notices.filter((n) => now.getTime() - Date.parse(n.createdAt) <= 7 * DAY).length;
  return { notices, recent };
});
