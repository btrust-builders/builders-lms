import {
  ActionsCell,
  ActionsHeaderCell,
  ColWidths,
  LastActiveCell,
  LearnerCell,
  LearnerTableHead,
  ProgressCell,
  StatusCell,
  TextCell,
} from "@/components/admin/analytics/learner-cells";
import { Users01 } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { LearnerAnalyticsRow } from "@/lib/types/analytics";

/**
 * The Self-Paced tab's table — Figma 12489:93095.
 *
 * Six columns (the comp draws the first at 371; see the Live Cohort table for
 * why both take 300).
 *
 * The comp prints a literal `00%` in row four's text node — not a rendering
 * artefact, an actual typo in our own fixture copy — and its Check-Ins column
 * contradicts its Overall Progress on every row (100% complete with 3 of 8
 * check-ins; 0% with 4 of 8). Both derive from `progress` here, so they agree.
 */
export function SelfPacedTable({ rows }: { rows: LearnerAnalyticsRow[] }) {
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
            <TextCell>
              {row.checkInsCompleted} of {row.checkInsTotal}
            </TextCell>
            <LastActiveCell iso={row.lastActive} />
            <StatusCell status={row.status} />
            <ActionsCell name={row.name} />
          </TableRow>
        ))}
      </tbody>
    </Table>
  );
}
