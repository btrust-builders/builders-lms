import { LearnerRowMenu } from "@/components/admin/analytics/learner-row-menu";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Checkbox } from "@/components/ui/checkbox";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TableCell, TableHead, TableHeaderCell } from "@/components/ui/table";
import type { LearnerRow } from "@/lib/types/learners";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";
import type { LearnerProgressStatus } from "@/lib/types/learners";
import { LEARNER_STATUS_SUMMARY } from "@/lib/validation/analytics-options";

/**
 * The parts the two learner tables share.
 *
 * The tables themselves are NOT shared: they carry different column sets, and
 * two instances is not a pattern. What must not drift between them — the
 * status vocabulary, the date format, the avatar treatment, the header
 * treatment and the kebab — is pulled up here instead, which is the call
 * `notice-block.tsx` made against the dashboard's notice row.
 *
 * Not `components/admin/learners-table.tsx` either: that one is column-fixed
 * and shared by two shipped screens, so bending it to a third column set is a
 * refactor well outside this section. Recorded as the follow-up.
 */

/**
 * `whitespace-nowrap` and a tighter inset on the narrow columns: at the comp's
 * own widths, "Avg Score" and "Check-Ins Completed" wrap to two lines against
 * `TableHeaderCell`'s 24px default. Stated once — this class and its reason
 * were previously copied into both tables, and a comment maintained in two
 * places is the thing that goes stale.
 */
export const LearnerTableHead = ({ children }: { children: React.ReactNode }) => (
  <TableHead className="[&_th]:whitespace-nowrap [&_th:not(:first-child)]:px-4">
    <tr>{children}</tr>
  </TableHead>
);

/** Fixed column widths, as the comp specifies them. */
export const ColWidths = ({ widths }: { widths: readonly number[] }) => (
  <colgroup>
    {widths.map((w) => (
      <col key={w} style={{ width: `${w}px` }} />
    ))}
  </colgroup>
);

export const ActionsHeaderCell = () => (
  <TableHeaderCell>
    <span className="sr-only">Actions</span>
  </TableHeaderCell>
);

/** A plain text cell — five of them across the two tables. */
export const TextCell = ({ children }: { children: React.ReactNode }) => (
  <TableCell className="px-6 text-sm text-gray-600">{children}</TableCell>
);

/**
 * A column the comp draws with nothing behind it — avg score, last active,
 * attendance, check-ins are recorded nowhere. A dash, which says so to a
 * screen reader and on hover, rather than a number someone made up.
 */
export const UntrackedCell = () => (
  <TextCell>
    <span title={NOT_TRACKED} aria-label={NOT_TRACKED}>
      —
    </span>
  </TextCell>
);

export function StatusCell({ status }: { status: LearnerProgressStatus }) {
  const { label, tone } = LEARNER_STATUS_SUMMARY[status];
  return (
    <TableCell className="px-6">
      <Badge tone={tone}>{label}</Badge>
    </TableCell>
  );
}

/**
 * Name, avatar and the select box.
 *
 * The checkbox is drawn by the comp and disabled here: the band contains no
 * bulk-action control of any kind, so a live checkbox would select into
 * nothing. Rendered rather than dropped, per the standing rule, and the same
 * call the cohort faculty card and the group roster got.
 *
 * Avatars are initials, not the comp's stock photographs — the standing rule in
 * `components/ui/avatar.tsx`. The semibold-gray-600 name over gray-600 email is
 * the comp's own treatment for this table (14/20 SemiBold over 14/20 #475467),
 * not the medium-gray-900-over-gray-500 the users and cohort tables use.
 */
export function LearnerCell({
  row,
  selectable = true,
}: {
  row: Pick<LearnerRow, "name" | "email">;
  /** False where the comp's list has no bulk action at all — the Submission Queue. */
  selectable?: boolean;
}) {
  return (
    <TableCell className="px-6">
      <div className="flex items-center gap-3">
        {selectable ? (
          <Checkbox
            checked={false}
            disabled
            readOnly
            aria-label={`Select ${row.name}`}
            className="shrink-0"
          />
        ) : null}
        <Avatar name={row.name} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold text-gray-600">{row.name}</span>
          <span className="truncate text-sm text-gray-600">{row.email}</span>
        </div>
      </div>
    </TableCell>
  );
}

/**
 * The progress cell: the enrolment's progress bar with a caption beside it.
 * A zero renders empty — the comp draws "0 of 3" as a 2.82% nub.
 */
export function ProgressCell({
  percent,
  caption,
  label,
}: {
  percent: number;
  caption: string;
  label: string;
}) {
  return (
    <TableCell className="px-6">
      <div className="flex items-center gap-3">
        <ProgressBar value={percent} label={label} className="min-w-0 flex-1" />
        <span className="shrink-0 text-sm font-medium text-gray-400">{caption}</span>
      </div>
    </TableCell>
  );
}

export function ActionsCell({ name }: { name: string }) {
  return (
    <TableCell className="px-6">
      <LearnerRowMenu name={name} />
    </TableCell>
  );
}
