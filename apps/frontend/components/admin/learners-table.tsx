"use client";

import { useSelection, type Selection } from "@/components/admin/row-selection-context";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Flag } from "@/components/ui/flag";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { LearnerRow } from "@/lib/types/learners";
import { LEARNER_STATUS } from "@/lib/validation/learner-options";

/**
 * The learners table — Figma 12489:90216 (pathway) and 12489:90473 (cohort).
 *
 * Every roster draws the same columns, widths and status vocabulary. What
 * differs is which actions the row kebab offers (`renderRowMenu`), whether
 * rows can be ticked (`LearnersTable` for the admin rosters,
 * `ReadOnlyLearnersTable` for the faculty ones), and — on the Student
 * profile's homegroup only — `compact`, which drops Date enrolled and
 * Homegroup.
 *
 * `renderRowMenu` is a function crossing into a client component, which cannot
 * be done from a server parent — React rejects it. It works here because the
 * callers are themselves client components (the thin adapters in
 * `admin/pathway/` and `admin/cohort/`), so the closure never crosses the RSC
 * boundary. That indirection is the whole reason the adapters exist; the server
 * tabs above them keep passing plain data.
 *
 * `"use client"` only for row selection, which it reads from
 * `RowSelectionProvider` rather than owning, so the Bulk actions button above
 * the table sees the same ticks.
 */
export function LearnersTable({
  learners,
  renderRowMenu,
}: {
  learners: readonly LearnerRow[];
  renderRowMenu: (learner: LearnerRow) => React.ReactNode;
}) {
  const selection = useSelection();
  return (
    <LearnersTableView learners={learners} selection={selection} renderRowMenu={renderRowMenu} />
  );
}

/**
 * The same table with no checkboxes — the faculty roster and My Students,
 * which have no bulk action to feed. A separate export rather than a
 * `selectable` flag: `useSelection` throws outside its provider on purpose,
 * and a hook cannot be called conditionally.
 */
export function ReadOnlyLearnersTable({
  learners,
  renderRowMenu,
  compact = false,
}: {
  learners: readonly LearnerRow[];
  renderRowMenu: (learner: LearnerRow) => React.ReactNode;
  /**
   * The Student profile's homegroup table (Figma 13728:182103): user, country,
   * progress and status only, to fit a 735px card. Same cells, fewer columns.
   */
  compact?: boolean;
}) {
  return (
    <LearnersTableView
      learners={learners}
      selection={null}
      renderRowMenu={renderRowMenu}
      compact={compact}
    />
  );
}

function LearnersTableView({
  learners,
  selection,
  renderRowMenu,
  compact = false,
}: {
  learners: readonly LearnerRow[];
  selection: Selection | null;
  renderRowMenu: (learner: LearnerRow) => React.ReactNode;
  compact?: boolean;
}) {
  return (
    <Table>
      {/* Compact lets Progress take the width the two dropped columns had. */}
      <colgroup>
        <col className="w-[280px]" />
        <col className="w-[130px]" />
        {!compact && <col className="w-[140px]" />}
        <col className={compact ? undefined : "w-[220px]"} />
        {!compact && <col className="w-[160px]" />}
        <col className="w-[120px]" />
        <col className="w-[61px]" />
      </colgroup>
      <TableHead>
        <tr>
          <TableHeaderCell>
            <span className="flex items-center gap-2">
              {selection ? (
                <input
                  type="checkbox"
                  checked={selection.allSelected}
                  onChange={selection.toggleAll}
                  aria-label="Select all learners"
                  className="size-5 rounded border-gray-300 accent-secondary-500"
                />
              ) : null}
              User
            </span>
          </TableHeaderCell>
          <TableHeaderCell>Country</TableHeaderCell>
          {!compact && <TableHeaderCell>Date enrolled</TableHeaderCell>}
          <TableHeaderCell>Progress</TableHeaderCell>
          {!compact && <TableHeaderCell>Homegroup</TableHeaderCell>}
          <TableHeaderCell>Status</TableHeaderCell>
          <TableHeaderCell>
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </tr>
      </TableHead>
      <tbody>
        {learners.map((learner) => {
          const status = LEARNER_STATUS[learner.status];
          return (
            <TableRow key={learner.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  {selection ? (
                    <input
                      type="checkbox"
                      checked={selection.selected.has(learner.id)}
                      onChange={() => selection.toggleOne(learner.id)}
                      aria-label={`Select ${learner.name}`}
                      className="size-5 shrink-0 rounded border-gray-300 accent-secondary-500"
                    />
                  ) : null}
                  <Avatar name={learner.name} />
                  <div className="ml-1 min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{learner.name}</p>
                    <p className="truncate text-sm text-gray-500">{learner.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2 text-sm text-gray-600">
                  <Flag code={learner.countryCode} />
                  {learner.countryName}
                </span>
              </TableCell>
              {!compact && (
                <TableCell className="text-sm text-gray-600">{learner.enrolledOn}</TableCell>
              )}
              <TableCell>
                <span className="flex items-center gap-3">
                  <ProgressBar
                    value={learner.progress}
                    label={`${learner.name} progress`}
                    className="flex-1"
                  />
                  <span className="shrink-0 text-sm text-gray-600">{learner.progress}%</span>
                </span>
              </TableCell>
              {!compact && (
                <TableCell className="text-sm text-gray-600">{learner.homegroup}</TableCell>
              )}
              <TableCell>
                <Badge tone={status.tone}>{status.label}</Badge>
              </TableCell>
              <TableCell>{renderRowMenu(learner)}</TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </Table>
  );
}
