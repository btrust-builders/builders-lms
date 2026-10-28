import { FacultyLearnersTable } from "@/components/faculty/cohort/faculty-learners-table";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Plus, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { LearnerPage } from "@/lib/types/learners";

/**
 * A faculty learner list — the cohort's Roster tab (Figma 13728:170923) and My
 * Students (13728:147918), which draw the same card with a different title,
 * assign button and filter.
 *
 * Bulk actions and the assign button are drawn and disabled: assigning
 * learners and bulk acts are admin writes, and the comp's faculty copy of
 * them has nothing behind it. Search is disabled (no search endpoint); the
 * `filter` slot is the one live control, a GET form field the caller owns.
 */
export function FacultyLearnersCard({
  title,
  assignLabel,
  searchId,
  roster,
  hrefFor,
  filter,
  emptyMessage,
  badge,
}: {
  title: string;
  assignLabel: string;
  /** Unique per document, for the search field. */
  searchId: string;
  roster: LearnerPage;
  hrefFor: (page: number) => string;
  /** Rendered beside the search field — My Students' cohort filter. */
  filter?: React.ReactNode;
  emptyMessage: string;
  /** Beside the title; the roster's total by default. A group shows members over seats. */
  badge?: React.ReactNode;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 px-6 pt-6">
        <CardHeader
          title={title}
          badge={badge ?? <Badge>{roster.total.toLocaleString("en-US")}</Badge>}
          actions={
            <>
              <Button variant="secondary" size="sm" disabled>
                Bulk actions
              </Button>
              <Button size="sm" disabled>
                <Plus className="size-4" />
                {assignLabel}
              </Button>
            </>
          }
          divider
        />
        <SearchFilterRow id={searchId} label="Search learners" actions={filter} className="pb-4" />
      </div>

      {roster.learners.length === 0 ? (
        <div className="px-6 pb-6">
          <EmptyState icon={Users01} message={emptyMessage} />
        </div>
      ) : (
        <>
          <FacultyLearnersTable learners={roster.learners} />
          <Pagination page={roster.page} totalPages={roster.totalPages} hrefFor={hrefFor} />
        </>
      )}
    </Card>
  );
}
