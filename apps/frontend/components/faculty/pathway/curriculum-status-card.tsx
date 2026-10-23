import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { WeekStatusBadge } from "@/components/admin/pathway/curriculum-tab";
import { AlertTriangle, BookOpen01, Eye, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSelect } from "@/components/ui/filter-select";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { plural } from "@/lib/analytics-display";
import type { CurriculumWeek, MyPathway } from "@/lib/types/pathways";

/**
 * "Curriculum Status" — Figma 13728:148820: one of the caller's pathways'
 * weeks as a table, the pathway picked by `?pathway=` (a GET form, like every
 * list filter here).
 *
 * Real: week, title, materials (its lectures) and status — Published, or
 * Locked as the Curriculum tab calls an unpublished week. Assignment is "—":
 * no assignment or Socratic-question data exists to count. The comp's In
 * Review / Draft / Not Started come from a review workflow that does not exist
 * either. Preview as learner, Add week and the row menu are authoring acts
 * (read-only slice), drawn disabled or left out; search has no endpoint. No
 * pagination: a pathway has at most 52 weeks.
 *
 * `weeks` is `null` when the curriculum read failed.
 */
export function CurriculumStatusCard({
  pathways,
  selected,
  weeks,
}: {
  pathways: MyPathway[];
  selected: string;
  weeks: CurriculumWeek[] | null;
}) {
  return (
    <Card className="flex flex-col gap-4 pt-6">
      <div className="flex flex-col gap-4 px-6">
        <CardHeader
          title="Curriculum Status"
          actions={
            <>
              <Button variant="secondary" size="sm" disabled>
                <Eye className="size-5" />
                Preview as learner
              </Button>
              <Button size="sm" disabled>
                <Plus className="size-5" />
                Add week
              </Button>
            </>
          }
        />
        <form method="get" action="/dashboard/pathways" className="flex items-center gap-2">
          <FilterSelect
            name="pathway"
            label="Pathway"
            options={pathways.map((p) => ({ value: p.pathway.slug, label: p.pathway.title }))}
            value={selected}
            className="w-56 shrink-0"
          />
          <SearchFilterRow
            id="faculty-curriculum-search"
            label="Search weeks"
            placeholder="Search by weeks, or titles"
            className="min-w-0 flex-1"
          />
        </form>
      </div>

      {weeks === null ? (
        <EmptyState
          icon={AlertTriangle}
          message="Could not load this curriculum. Refresh to try again."
          className="pb-6"
        />
      ) : weeks.length === 0 ? (
        <EmptyState icon={BookOpen01} message="No curriculum weeks yet" className="pb-6" />
      ) : (
        <Table aria-label="Curriculum status">
          <colgroup>
            <col className="w-28" />
            <col />
            <col className="w-32" />
            <col className="w-56" />
            <col className="w-40" />
          </colgroup>
          <TableHead>
            <tr>
              <TableHeaderCell>Week</TableHeaderCell>
              <TableHeaderCell>Title</TableHeaderCell>
              <TableHeaderCell>Materials</TableHeaderCell>
              <TableHeaderCell>Assignment</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </tr>
          </TableHead>
          <tbody>
            {weeks.map((week, index) => (
              <TableRow key={week.id} className="text-sm text-gray-600">
                <TableCell>Week {index + 1}</TableCell>
                <TableCell className="truncate">{week.title}</TableCell>
                <TableCell>
                  <span title={plural(week.items.length, "lecture")}>{week.items.length}</span>
                </TableCell>
                <TableCell>—</TableCell>
                <TableCell>
                  <WeekStatusBadge published={week.published} />
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
