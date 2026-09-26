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
import { plural } from "@/lib/analytics-display";
import type { LearnerAnalyticsRow } from "@/lib/types/analytics";

/**
 * The Live Cohort tab's table — Figma 12489:92780.
 *
 * Seven columns summing to the 1111 content column. The Self-Paced table draws
 * the same first column at 371 for the same fixtures; 300 is taken for both and
 * the difference recorded.
 *
 * The comp has no empty state for either table. One is built and recorded — a
 * cohort with no learners is one click away.
 */
export function LiveCohortTable({ rows }: { rows: LearnerAnalyticsRow[] }) {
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
              // The fraction, not the percentage column's bar — see ProgressCell.
              percent={Math.round((row.modulesCompleted / row.modulesTotal) * 100)}
              caption={`${row.modulesCompleted} of ${row.modulesTotal} completed`}
              label={`${row.name} module progress`}
            />
            <TextCell>{row.avgScore === null ? "-" : `${row.avgScore}%`}</TextCell>
            <LastActiveCell iso={row.lastActive} />
            <TextCell>{plural(row.attendance, "lesson")}</TextCell>
            <StatusCell status={row.status} />
            <ActionsCell name={row.name} />
          </TableRow>
        ))}
      </tbody>
    </Table>
  );
}
