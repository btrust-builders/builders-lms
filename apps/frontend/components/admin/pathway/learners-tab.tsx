import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { ChevronDown, UserPlus02, Users01 } from "@/components/icons";
import { PathwayLearnersTable } from "@/components/admin/pathway/pathway-learners-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  total,
  totalPages,
  page,
  hrefFor,
}: {
  learners: PathwayLearner[];
  total: number;
  totalPages: number;
  page: number;
  hrefFor: (page: number) => string;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 px-6 pt-6">
        <CardHeader
          title="Pathway Learners"
          badge={<Badge>{total.toLocaleString("en-US")} users</Badge>}
          actions={
            <>
              <Button variant="secondary" size="sm" disabled>
                Bulk actions
                <ChevronDown className="size-5" />
              </Button>
              <Button size="sm" disabled>
                <UserPlus02 />
                Invite users
              </Button>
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
          <PathwayLearnersTable learners={learners} />
          <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
        </>
      )}
    </Card>
  );
}
