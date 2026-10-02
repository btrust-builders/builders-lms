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
 * The Self-Paced tab's table — Figma 12489:93095.
 *
 * Six columns (the comp draws the first at 371; see the Live Cohort table for
 * why both take 300). Check-Ins and Last Active have nothing behind them and
 * read "—".
 */
export function SelfPacedTable({ rows }: { rows: LearnerRow[] }) {
  if (rows.length === 0) {
    return <EmptyState icon={Users01} message="No self-paced learners yet" className="py-12" />;
  }

  return (
    <Table>
      <ColWidths widths={[300, 268, 173, 121, 110, 68]} />
      <LearnerTableHead>
        <TableHeaderCell>Student Name</TableHeaderCell>
        <TableHeaderCell>Overall Progress</TableHeaderCell>
        <TableHeaderCell>Check-Ins Completed</TableHeaderCell>
        <TableHeaderCell>Last Active</TableHeaderCell>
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
              label={`${row.name} overall progress`}
            />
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
