import { LearnerCell, TextCell } from "@/components/admin/analytics/learner-cells";
import { ReviewSubmissionLink } from "@/components/faculty/submission/review-submission-link";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import { relativeAge } from "@/lib/admin-display";
import { weekShortLabel } from "@/lib/submission-display";
import type { SubmissionQueueRow } from "@/lib/types/submissions";
import { SUBMISSION_STATUS, SUBMISSION_TYPE_LABELS } from "@/lib/validation/submission-options";

/** The comp's column widths across its 1110px card, the kebab's 64 given to Review. */
const COLUMNS = [266, 300, 80, 106, 122, 120, 116] as const;

/**
 * The Submission Queue table — Figma 13728:148191: Student, Assignment, Week,
 * Type, Submitted, Status, and a Review link to the submission's page.
 *
 * Not drawn: the row checkboxes and the row kebab. The comp draws both and
 * neither has contents — no bulk action and no menu item is specified — so
 * Review is the row's one action, where the kebab sat. A server component:
 * nothing here is interactive beyond a link.
 */
export function SubmissionsTable({ rows }: { rows: SubmissionQueueRow[] }) {
  return (
    <Table>
      <colgroup>
        {COLUMNS.map((width, i) => (
          <col key={i} style={{ width: `${width}px` }} />
        ))}
      </colgroup>
      <TableHead className="[&_th]:whitespace-nowrap">
        <tr>
          <TableHeaderCell>Student</TableHeaderCell>
          <TableHeaderCell>Assignment</TableHeaderCell>
          <TableHeaderCell>Week</TableHeaderCell>
          <TableHeaderCell>Type</TableHeaderCell>
          <TableHeaderCell>Submitted</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
          <TableHeaderCell>
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </tr>
      </TableHead>
      <tbody>
        {rows.map((row) => {
          const status = SUBMISSION_STATUS[row.status];
          return (
            <TableRow key={row.id}>
              <LearnerCell row={row.learner} selectable={false} />
              <TextCell>
                <span className="line-clamp-2">{row.assignmentTitle}</span>
              </TextCell>
              <TextCell>{weekShortLabel(row.weekNumber)}</TextCell>
              <TableCell>
                <Badge>{SUBMISSION_TYPE_LABELS[row.submissionType]}</Badge>
              </TableCell>
              <TextCell>
                <span className="whitespace-nowrap">{relativeAge(row.submittedAt)}</span>
              </TextCell>
              <TableCell>
                <Badge tone={status.tone}>{status.label}</Badge>
              </TableCell>
              <TableCell className="text-right">
                <ReviewSubmissionLink row={row} />
              </TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </Table>
  );
}
