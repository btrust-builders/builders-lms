/**
 * MOCK DATA for the admin DASHBOARD. None of this is real.
 *
 * The user directory used to live here too. It is `GET /users` now, mapped in
 * `lib/api/users.ts`; what is left is the dashboard's pathway distribution and
 * pending-actions queue, which have no tables behind them yet. The shapes are
 * written as API responses, so replacing each is one `serverFetch`.
 *
 * Notices moved to `lib/mock/notices.ts` when they got their own page.
 *
 * Content is copied from the Figma frames so the implementation can be
 * compared against the design directly.
 */

import { PATHWAY_OPTIONS } from "@/lib/data/pathways";
import type { PathwayDistribution, PendingAction } from "@/lib/types/admin";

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
