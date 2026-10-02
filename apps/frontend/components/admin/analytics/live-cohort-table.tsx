import {
  ActionsCell,
  ActionsHeaderCell,
  ColWidths,
  LearnerCell,
  LearnerTableHead,
  ProgressCell,
  StatusCell,
  UntrackedCell,
} from "@/components/admin/analytics/learner-cells";
import { Users01 } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The Live Cohort tab's table — Figma 12489:92780.
 *
 * Seven columns summing to the 1111 content column. The Self-Paced table draws
 * the same first column at 371 for the same fixtures; 300 is taken for both and
 * the difference recorded.
 *
 * The comp's Progress column reads "N of 3 completed" modules; nothing records
 * per-module completion, so it is the enrolment's progress, the bar the
 * Self-Paced table already draws. Avg Score, Last Active and Attendance have
 * nothing behind them and read "—".
 *
 * The comp has no empty state for either table. One is built and recorded — a
 * cohort with no learners is one click away.
 */
export function LiveCohortTable({ rows }: { rows: LearnerRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={Users01} message="No live cohort learners yet" className="py-12" />;
  }

  return (
    <Table>
      <ColWidths widths={[300, 268, 106, 121, 138, 110, 68]} />
      <LearnerTableHead>
        <TableHeaderCell>Student Name</TableHeaderCell>
        <TableHeaderCell>Progress</TableHeaderCell>
        <TableHeaderCell>Avg Score</TableHeaderCell>
        <TableHeaderCell>Last Active</TableHeaderCell>
        <TableHeaderCell>Attendance</TableHeaderCell>
        <TableHeaderCell>Status</TableHeaderCell>
        <ActionsHeaderCell />
      </LearnerTableHead>
      <tbody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <LearnerCell row={row} />
            <ProgressCell
              percent={row.progress}
              caption={`${row.progress}%`}
              label={`${row.name} progress`}
            />
            <UntrackedCell />
            <UntrackedCell />
            <UntrackedCell />
            <StatusCell status={row.status} />
            <ActionsCell name={row.name} />
          </TableRow>
        ))}
      </tbody>
    </Table>
  );
}
