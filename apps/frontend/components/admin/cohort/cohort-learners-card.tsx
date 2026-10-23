import { CohortBulkActionsMenu } from "@/components/admin/cohort/cohort-menus";
import { CohortLearnersTable } from "@/components/admin/cohort/cohort-learners-table";
import { RowSelectionProvider } from "@/components/admin/row-selection-context";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Plus, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * "Cohort Learners" — Figma 12489:90473.
 *
 * Structurally the pathway Learners tab with a different title, badge, header
 * buttons, search id and empty copy. Deliberately NOT shared with it: five
 * parameters for two callers would leave one of them a shell, and two
 * instances is not a pattern. The third is here now — `FacultyLearnersCard`,
 * read-only — so the next roster card is the time to fold the three.
 *
 * `RowSelectionProvider` brackets the header and the table so the Bulk actions
 * button sees what the checkboxes tick.
 */
export function CohortLearnersCard({
  cohortSlug,
  pathwaySlug,
  learners,
  total,
  page,
  totalPages,
  hrefFor,
}: {
  cohortSlug: string;
  /** For suspend, which goes through the pathway's enrolment endpoint. */
  pathwaySlug: string;
  learners: LearnerRow[];
  total: number;
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  return (
    <RowSelectionProvider ids={learners.map((l) => l.id)}>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Cohort Learners"
            badge={<Badge>{total.toLocaleString("en-US")}</Badge>}
            actions={
              <>
                <CohortBulkActionsMenu cohortSlug={cohortSlug} />
                {/* Needs a learner picker, which does not exist. */}
                <Button size="sm" disabled>
                  <Plus className="size-4" />
                  Assign Learners
                </Button>
              </>
            }
            divider
          />
          <SearchFilterRow id="cohort-learner-search" label="Search learners" className="pb-4" />
        </div>

        {learners.length === 0 ? (
          <div className="px-6 pb-6">
            <EmptyState icon={Users01} message="No learners assigned yet" />
          </div>
        ) : (
          <>
            <CohortLearnersTable
              learners={learners}
              cohortSlug={cohortSlug}
              pathwaySlug={pathwaySlug}
            />
            <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
          </>
        )}
      </Card>
    </RowSelectionProvider>
  );
}
