import { InviteUsersButton } from "@/components/admin/invite-users-dialog";
import { BulkActionsMenu } from "@/components/admin/pathway/pathway-menus";
import { RowSelectionProvider } from "@/components/admin/row-selection-context";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Users01 } from "@/components/icons";
import { PathwayLearnersTable } from "@/components/admin/pathway/pathway-learners-table";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { PathwayLearner } from "@/lib/types/pathways";

/**
 * The Learners tab — Figma 12489:90216, with 12489:89962 as its empty state.
 *
 * Structurally the User Directory with a different column set, so it reuses the
 * same card chrome, search row and pagination.
 */
export function LearnersTab({
  learners,
  pathwayId,
  total,
  totalPages,
  page,
  hrefFor,
}: {
  learners: PathwayLearner[];
  pathwayId: string;
  total: number;
  totalPages: number;
  page: number;
  hrefFor: (page: number) => string;
}) {
  return (
    // The provider brackets both the header and the table, because the Bulk
    // actions button needs to know what the table's checkboxes have ticked.
    <RowSelectionProvider ids={learners.map((l) => l.id)}>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Pathway Learners"
            badge={<Badge>{total.toLocaleString("en-US")} users</Badge>}
            actions={
              <>
                <BulkActionsMenu pathwayId={pathwayId} />
                <InviteUsersButton size="sm" />
              </>
            }
            divider
          />
          <SearchFilterRow id="pathway-learner-search" label="Search learners" className="pb-4" />
        </div>

        {learners.length === 0 ? (
          <div className="px-6 pb-6">
            <EmptyState icon={Users01} message="No learners enrolled yet" />
          </div>
        ) : (
          <>
            <PathwayLearnersTable learners={learners} pathwayId={pathwayId} />
            <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
          </>
        )}
      </Card>
    </RowSelectionProvider>
  );
}
