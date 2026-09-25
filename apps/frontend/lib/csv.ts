import type { LearnerRow } from "@/lib/types/learners";

/**
 * The learner export format.
 *
 * Here rather than in a server action because a `"use server"` module may only
 * export async functions — the columns table and the escape helper cannot live
 * beside the action that uses them once a second action needs them too.
 *
 * Actions return the finished text rather than rows: which columns, in which
 * order, under which labels is one decision, and splitting it across the
 * boundary made object-key order an implicit contract.
 */

/** Columns and header labels, in the table's own order. */
const EXPORT_COLUMNS: readonly [string, (l: LearnerRow) => string][] = [
  ["Name", (l) => l.name],
  ["Email", (l) => l.email],
  ["Country", (l) => l.countryName],
  ["Enrolled", (l) => l.enrolledOn],
  ["Progress", (l) => `${l.progress}%`],
  ["Homegroup", (l) => l.homegroup],
  ["Status", (l) => l.status],
];

/** Doubling quotes is RFC 4180's escape. */
const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;

export function learnerCsv(rows: readonly LearnerRow[]) {
  return [
    EXPORT_COLUMNS.map(([header]) => csvCell(header)).join(","),
    ...rows.map((l) => EXPORT_COLUMNS.map(([, read]) => csvCell(read(l))).join(",")),
  ].join("\n");
}
