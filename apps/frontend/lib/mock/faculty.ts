import "server-only";
import { cache } from "react";
import type { NoticeList } from "@/lib/api/notices";
import type { FacultyDashboard } from "@/lib/types/faculty-dashboard";

/**
 * FIXTURE — the faculty dashboard's data until the backend has an
 * instructor-scoped endpoint. Every data route today sits behind
 * `require_admin` and nothing filters by `cohort_faculty.user_id`, so there is
 * nothing an instructor's token may read; building that is its own change.
 *
 * Copy follows the comp (Figma 13728:147419) with two corrections: "Excercise"
 * is spelled properly, and the ages are real instants run through
 * `relativeAge()` rather than strings — which also retires the comp's
 * "3 day ago".
 *
 * Every date is computed per call from `now`, so the cohort stays live and the
 * queue keeps its shape whatever day the page is opened. Server-only: nothing
 * here should reach a client chunk.
 */
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const ago = (now: Date, ms: number) => new Date(now.getTime() - ms).toISOString();
/** `YYYY-MM-DD`, the shape `cohorts.start_date` has on the wire. */
const day = (now: Date, offsetDays: number) =>
  new Date(now.getTime() + offsetDays * DAY).toISOString().slice(0, 10);

const people = (names: string[]) => names.map((name, i) => ({ id: `fx-${i}-${name}`, name }));

/** React-`cache`d per request, like the API readers it stands in for. */
export const getFacultyDashboard = cache(async function getFacultyDashboard(
  now: Date = new Date(),
): Promise<FacultyDashboard> {
  return {
    cohorts: [
      { slug: "mastering-bitcoin-cohort-1", title: "MB - Cohort 1" },
      { slug: "bitcoin-from-cli-cohort-1", title: "BC - Cohort 1" },
    ],
    featured: {
      slug: "mastering-bitcoin-cohort-1",
      title: "MB - Cohort 1",
      pathwayTitle: "Mastering Bitcoin",
      // 30 days in, so `currentWeek` reads 5 as drawn; a 13-week run, as the
      // comp's May 6 - Aug 6.
      startDate: day(now, -30),
      endDate: day(now, -30 + 13 * 7),
      status: "live",
      capacityTotal: 40,
      enrolled: 35,
      pendingReviews: 20,
      averageProgress: 75,
      progressChange: 2,
    },
    reviewQueue: [
      { id: "fx-sub-1", title: "Exercise PR: The Bitcoin Network & Consensus", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 12 * HOUR) },
      { id: "fx-sub-2", title: "Mining & Proof of Work", learner: "Michael Eze", country: "Ghana", submittedAt: ago(now, 1 * DAY) },
      { id: "fx-sub-3", title: "Bitcoin Script & Opcodes", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 2 * DAY) },
      { id: "fx-sub-4", title: "Bitcoin Addresses & Transactions", learner: "Michael Eze", country: "Kenya", submittedAt: ago(now, 3 * DAY) },
      { id: "fx-sub-5", title: "Lightning Network Basics", learner: "Michael Eze", country: "Nigeria", submittedAt: ago(now, 10 * DAY) },
    ],
    homegroups: [
      {
        slug: "homegroup-a",
        name: "Homegroup A",
        memberCount: 6,
        members: people(["Gloria Yusuf", "Kofi Appiah", "Fatima Diallo", "Chidi Okafor", "Amara Nwosu", "Tunde Bello"]),
      },
      {
        slug: "homegroup-b",
        name: "Homegroup B",
        memberCount: 15,
        members: people(["Ama Mensah", "Yaw Boateng", "Zainab Musa", "Kwame Asante", "Ngozi Eze", "Ibrahim Sow", "Aisha Kamara", "Emeka Obi", "Lindiwe Dube"]),
      },
      {
        slug: "homegroup-c",
        name: "Homegroup C",
        memberCount: 5,
        members: people(["Sipho Ndlovu", "Wanjiru Kamau", "Moussa Traore", "Efua Owusu", "Bola Adeyemi"]),
      },
    ],
    leaderboard: [
      { id: "fx-lb-1", name: "Gloria Yusuf", score: 88 },
      { id: "fx-lb-2", name: "Kofi Appiah", score: 77 },
      { id: "fx-lb-3", name: "Fatima Diallo", score: 71 },
    ],
  };
});

/**
 * The notices an instructor sees, shaped as `listNotices()` returns them so
 * the swap is to that reader once `GET /notices` admits instructors. Read by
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
