/**
 * MOCK DATA for the admin screens. None of this is real.
 *
 * The admin dashboard and user directory (Figma 12489:71503 and 12489:72115)
 * show cohorts, pathways, notices, pending submissions and completion metrics.
 * The backend has none of it: `apps/backend/src/routes/` exposes only `/health`
 * and the `/auth/*` endpoints, and Postgres has one relevant table, `users`,
 * with no avatar, status, or enrolment columns. There is no `GET /users`.
 *
 * So the screens are built against this module instead. The shapes below are
 * deliberately written as API responses rather than as view models, so that
 * replacing them is one `serverFetch` per section and no change to any
 * component:
 *
 *     const notices = latestNotices;                       // today
 *     const notices = await serverFetch<Notice[]>(         // later
 *       "/admin/notices", { token });
 *
 * Content is copied from the Figma frames so the implementation can be
 * compared against the design directly.
 */

import { PATHWAY_OPTIONS } from "@/lib/data/pathways";
import type {
  AdminUser,
  Notice,
  PathwayDistribution,
  PendingAction,
  UsersDirectory,
} from "@/lib/types/admin";

export const usersDirectory: UsersDirectory = {
  total: 1723,
  totalPages: 10,
  users: [
    {
      id: "1",
      name: "Gloria Yususf",
      email: "gloria@gmail.com",
      countryCode: "NG",
      countryName: "Nigeria",
      roleLabel: "Learner - Self-paced",
      pathway: "Mastering Bitcoin",
      status: "active",
      avatarUrl: null,
    },
    {
      id: "2",
      name: "Abubakar Yusuf",
      email: "yusufabubakar@gmail.com",
      countryCode: "GH",
      countryName: "Ghana",
      roleLabel: "Faculty",
      pathway: null,
      status: "inactive",
      avatarUrl: null,
    },
    {
      id: "3",
      name: "Kofi Appiah",
      email: "appiahkofy@gmail.com",
      countryCode: "UG",
      countryName: "Uganda",
      roleLabel: "Mentor",
      pathway: "Open Source Fellowship",
      status: "active",
      avatarUrl: null,
    },
    {
      id: "4",
      name: "Fatima Diallo",
      email: "diallof@gmail.com",
      countryCode: "KE",
      countryName: "Kenya",
      roleLabel: "Learner - Live Cohort",
      pathway: "Rust for Bitcoiners",
      status: "inactive",
      avatarUrl: null,
    },
    {
      id: "5",
      name: "Eliah Kiprop",
      email: "eliahkiprop@gmail.com",
      countryCode: "EG",
      countryName: "Egypt",
      roleLabel: "Learner - Live Cohort",
      pathway: "Language Clubs",
      status: "at-risk",
      avatarUrl: null,
    },
    {
      id: "6",
      name: "Zainab Alao",
      email: "zeealao@gmail.com",
      countryCode: "NG",
      countryName: "Nigeria",
      roleLabel: "Learner - Self-paced",
      pathway: "Start your Career in BOSS Challenge",
      status: "active",
      avatarUrl: null,
    },
    {
      id: "7",
      name: "Chinedu Okafor",
      email: "chineduokafor@gmail.com",
      countryCode: "RW",
      countryName: "Rwanda",
      roleLabel: "Mentor",
      pathway: "UX Copywriter",
      status: "at-risk",
      avatarUrl: null,
    },
  ],
};

/**
 * Names come from the pathway vocabulary rather than being retyped, so the
 * dashboard cannot end up naming pathways the Pathways screen does not have.
 * Only the figures are local to the dashboard.
 */
const LEARNERS_BY_PATHWAY: Record<string, { learners: number; percent: number }> = {
  "mastering-bitcoin": { learners: 1000, percent: 58 },
  "bitcoin-from-cli": { learners: 200, percent: 12 },
  "rust-for-bitcoiners": { learners: 100, percent: 6 },
  "language-clubs": { learners: 300, percent: 18 },
  "open-source-fellowship": { learners: 50, percent: 3 },
  "start-your-career-in-boss-challenge": { learners: 50, percent: 3 },
};

export const pathwayDistribution: PathwayDistribution[] = PATHWAY_OPTIONS.map((option) => ({
  pathway: option.label,
  ...LEARNERS_BY_PATHWAY[option.value],
}));

export const pendingActions: PendingAction[] = [
  {
    id: "1",
    title: "Flagged Submission – Assignment #47",
    kind: "Flagged",
    meta: "Student: Michael Eze • Live Cohort • Reason: Possible plagiarism",
    age: "12 hours ago",
    actionLabel: "Resolve",
  },
  {
    id: "2",
    title: "New Pathway Content – Week 3 Materials",
    kind: "Review",
    meta: "Mastering Bitcoin pathway • Submitted by Faculty: Dr. Adebayo",
    age: "1 day ago",
    actionLabel: "Review",
  },
  {
    id: "3",
    title: "New Application – Rust for Bitcoiners",
    kind: "Applications",
    meta: "John Doe • john.doe@email.com • Nigeria",
    age: "2 days ago",
    actionLabel: "Review application",
  },
  {
    id: "4",
    title: "Updated Assignment – Rust Exercise",
    kind: "Review",
    meta: "Rust for Bitcoiners pathway • Submitted by Faculty: Sarah Okoro",
    age: "3 days ago",
    actionLabel: "Review",
  },
  {
    id: "5",
    title: "Flagged Submission – Quiz Attempt",
    kind: "Flagged",
    meta: "Student: Fatima Ibrahim • Self-Paced • Reason: Unusual completion time",
    age: "2026-06-12",
    actionLabel: "Resolve",
  },
  {
    id: "6",
    title: "New Application – Bitcoin from CLI",
    kind: "Applications",
    meta: "Aisha Bello • aisha.bello@email.com • Ghana",
    age: "2026-06-24",
    actionLabel: "Review",
  },
];

export const pendingActionsCount = 24;

export const latestNotices: Notice[] = [
  {
    id: "1",
    kind: "Announcement",
    age: "2 days ago",
    title: "Bitcoin Seminar #24 Scheduled",
    body: "Join us this Friday as we review recent PRs in Bitcoin Core and discuss BIP324 updates. Prepare your questions!",
  },
  {
    id: "2",
    kind: "Deadline",
    age: "7 days ago",
    title: "Week 4 Exercise Submission Due",
    body: "A reminder for the Live Cohort students: your raw transaction scripting scripts must be submitted by Monday 12:00 UTC.",
  },
  {
    id: "3",
    kind: "Resources",
    age: "2026-06-12",
    title: "Updated bitcoin-cli Reference Guide",
    body: "We've added a cheat sheet for transaction encoding commands to the CLI resources page.",
  },
];

/* ------------------------------------------------------------------------- *
 * Mutators
 *
 * The modals write through these rather than pushing into the arrays directly,
 * so every write to the fixtures has a name and one place to change. Each one
 * becomes a `serverFetch` POST when the endpoint exists, and nothing that reads
 * these exports has to change.
 *
 * This is process memory, not storage: it is shared by everyone hitting the
 * same server and it resets on restart or rebuild. Fine for fixtures, and the
 * reason the UI never promises the data was saved.
 * ------------------------------------------------------------------------- */

/**
 * How many fixtures each list keeps. Without a cap these module-scope arrays
 * grow for the life of the process, so every notice posted and every address
 * invited would be added to every later response, for every user.
 */
const MAX_FIXTURES = 20;

/** Newest first, matching how the panel reads. */
export function addNotice(notice: Omit<Notice, "id" | "age">) {
  latestNotices.unshift({
    ...notice,
    id: crypto.randomUUID(),
    age: "just now",
  });
  latestNotices.length = Math.min(latestNotices.length, MAX_FIXTURES);
}

/**
 * An invite is not a user, but the directory is the only place the design gives
 * feedback, so each address is prepended as a row: the address stands in for
 * the name, there is no country (the Flag falls back to a globe) and no
 * pathway, and the status is `inactive` — the nearest thing the design's
 * vocabulary has to "invited, not yet accepted".
 */
export function addInvitedUsers(emails: string[], roleLabel: string) {
  const rows: AdminUser[] = emails.map((email) => ({
    id: crypto.randomUUID(),
    name: email,
    email,
    countryCode: "",
    countryName: "—",
    roleLabel,
    pathway: null,
    status: "inactive",
    avatarUrl: null,
  }));
  usersDirectory.users.unshift(...rows);
  usersDirectory.users.length = Math.min(usersDirectory.users.length, MAX_FIXTURES);
  usersDirectory.total += rows.length;
}
