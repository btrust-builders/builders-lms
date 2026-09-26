import type { Notice } from "@/lib/types/notices";

/**
 * MOCK DATA for notices. None of this is real.
 *
 * Moved out of `lib/mock/admin.ts` when notices got their own page — that
 * module was the last one serving three unrelated screens, and every other
 * section has its own fixture module.
 *
 *     const notices = latestNotices;                       // today
 *     const notices = await serverFetch<Notice[]>(         // later
 *       "/admin/notices", { token });
 *
 * Process memory: it resets on restart, and an HMR reload drops whatever was
 * just posted. Seed instants are literals with a shelf life — "7 days ago"
 * reads "3 months ago" by December — which is the same trade every other
 * fixture module here takes.
 *
 * Six seeds rather than the original three: the Notices & Events card draws
 * four blocks and scrolls, so three would never exercise the scroller. That
 * also fills the dashboard's Latest Notices card, which previously had slack.
 */
export const latestNotices: Notice[] = [
  {
    id: "1",
    kind: "Announcement",
    createdAt: "2026-09-24T09:15:00.000Z",
    title: "Bitcoin Seminar #24 Scheduled",
    body: "Join us this Friday as we review recent PRs in Bitcoin Core and discuss BIP324 updates. Prepare your questions!",
    audience: ["All users"],
  },
  {
    id: "2",
    kind: "Deadline",
    createdAt: "2026-09-19T16:40:00.000Z",
    title: "Week 4 Exercise Submission Due",
    body: "A reminder for the Live Cohort students: your raw transaction scripting scripts must be submitted by Monday 12:00 UTC.",
    audience: ["Learner - Live cohort"],
  },
  {
    id: "3",
    kind: "Resources",
    createdAt: "2026-06-12T11:00:00.000Z",
    title: "Updated bitcoin-cli Reference Guide",
    body: "We've added a cheat sheet for transaction encoding commands to the CLI resources page.",
    audience: ["Learner - Self-paced", "Faculty"],
  },
  {
    id: "4",
    kind: "Announcement",
    createdAt: "2026-09-22T08:05:00.000Z",
    title: "Demo day moved to the main room",
    body: "Capacity was tighter than expected, so October's demo day runs in the main room instead of Room 2.",
    audience: ["All users"],
  },
  {
    id: "5",
    kind: "Deadline",
    createdAt: "2026-09-15T13:30:00.000Z",
    title: "Mentor applications close Friday",
    body: "If you are planning to mentor next cohort, get your application in before 17:00 UTC on Friday.",
    audience: ["Mentor", "Faculty"],
  },
  {
    id: "6",
    kind: "Resources",
    createdAt: "2026-08-30T10:20:00.000Z",
    title: "New signet faucet for workshop exercises",
    body: "The workshop track now has its own faucet so you are not competing with the public one for coins.",
    audience: ["Learner - Self-paced", "Moderator"],
  },
];

/**
 * How many notices the fixture keeps. Without a cap this module-scope array
 * grows for the life of the process.
 */
const MAX_FIXTURES = 20;

/** Newest first, matching how both cards read. */
export function addNotice(notice: Omit<Notice, "id" | "createdAt">) {
  latestNotices.unshift({
    ...notice,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  });
  latestNotices.length = Math.min(latestNotices.length, MAX_FIXTURES);
}

/** A function, not a const — `latestNotices` is mutated by `addNotice`. */
export const noticeCount = () => latestNotices.length;
