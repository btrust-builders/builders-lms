import { InviteUsersButton } from "@/components/admin/invite-users-dialog";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { ChevronDown } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Pagination } from "@/components/ui/pagination";

/**
 * The chrome both learner tables sit in — Figma 12489:92753 and 12489:93068.
 *
 * Shared because the two cards are byte-identical above and below the table:
 * the same header, description, two buttons, filter row and pagination. Only
 * the COLUMNS differ, so the column sets are the two separate components and
 * this is the one shell. Sharing the table itself would need a column-config
 * prop on something two screens already ship.
 *
 * The filter row IS `components/admin/search-filter-row.tsx` — it gained a
 * `placeholder` and an `actions` slot so the field, including the fragile
 * `controlClassName` override, exists once.
 *
 * Every control here except Invite users is disabled — there is no search
 * endpoint, no grade or status filter vocabulary, and no submissions screen.
 * Invite users is the exception because `invite-users-dialog.tsx` already
 * exists and already works.
 */
export function LearnerTableCard({
  id,
  title,
  description,
  total,
  page,
  pages,
  hrefFor,
  children,
}: {
  id: string;
  title: string;
  description: string;
  total: number;
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
  children: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col">
      <div className="flex flex-col gap-4 px-6 pt-6">
        <CardHeader
          title={title}
          badge={<Badge>{total.toLocaleString("en-US")}</Badge>}
          description={description}
          divider
          actions={
            <>
              <Button variant="secondary" size="md" disabled className="gap-2">
                All Submissions
                <ChevronDown className="size-5" />
              </Button>
              <InviteUsersButton size="md" />
            </>
          }
        />

        <SearchFilterRow
          id={id}
          label="Search learners"
          placeholder="Search learners..."
          actions={
            <>
              <Button variant="secondary" size="sm" disabled>
                All Grades
                <ChevronDown className="size-5" />
              </Button>
              <Button variant="secondary" size="sm" disabled>
                All Statuses
                <ChevronDown className="size-5" />
              </Button>
            </>
          }
        />
      </div>

      <div className="mt-4">{children}</div>

      {/* Derived from the row count. The comp draws ten pages over seven rows
          against a badge reading 586. */}
      {pages > 1 ? <Pagination page={page} totalPages={pages} hrefFor={hrefFor} /> : null}
    </Card>
  );
}
