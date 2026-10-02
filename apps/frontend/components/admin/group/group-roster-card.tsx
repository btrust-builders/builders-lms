import { GroupMembersTable } from "@/components/admin/group/group-members-table";
import { RowSelectionProvider } from "@/components/admin/row-selection-context";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Stars02, UserPlus02, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * "Roster" — Figma 12489:91120.
 *
 * Structurally the cohort learners card with a different title, badge, header
 * buttons, search id and empty copy. Deliberately NOT shared with it, and this
 * is the third list card, which is the point at which
 * `cohort-learners-card.tsx` invited a revisit. The answer is still no: the
 * three differ in nine slots, seven of them pass-throughs, over an eighteen-line
 * skeleton of primitives that are already shared. What genuinely repeats —
 * `LearnersTable`, `LearnerActionsMenu`, `RowSelectionProvider`,
 * `SearchFilterRow`, `Pagination`, `EmptyState` — is reused here unchanged.
 *
 * Bulk actions is a disabled button rather than a menu, the inverse of the call
 * made on the cohort faculty card: there a bulk control was drawn with no
 * selection behind it, here the table draws checkboxes and a select-all with no
 * control drawn for them. Either way, one disabled control beats a menu of
 * permanently dead items.
 */
export function GroupRosterCard({
  groupSlug,
  pathwaySlug,
  members,
  total,
  page,
  totalPages,
  hrefFor,
}: {
  groupSlug: string;
  /** For suspend, which goes through the pathway's enrolment endpoint. */
  pathwaySlug: string;
  members: LearnerRow[];
  total: number;
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  return (
    <RowSelectionProvider ids={members.map((m) => m.id)}>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Roster"
            badge={<Badge>{total.toLocaleString("en-US")}</Badge>}
            actions={
              <>
                <Button variant="secondary" size="sm" disabled>
                  Bulk actions
                </Button>
                {/* Drawn, disabled: which learners, from where, and whether
                    capacity binds are all unspecified. The two Auto-generate
                    modals are the surface the design does specify. */}
                <Button variant="secondary" size="sm" disabled>
                  <Stars02 className="size-5" />
                  Auto-assign learners
                </Button>
                <Button size="sm" disabled>
                  <UserPlus02 className="size-5" />
                  Assign Learners
                </Button>
              </>
            }
            divider
          />
          <SearchFilterRow id="group-member-search" label="Search members" className="pb-4" />
        </div>

        {members.length === 0 ? (
          <div className="px-6 pb-6">
            <EmptyState icon={Users01} message="No learners in this group yet" />
          </div>
        ) : (
          <>
            <GroupMembersTable members={members} groupSlug={groupSlug} pathwaySlug={pathwaySlug} />
            <Pagination page={page} totalPages={totalPages} hrefFor={hrefFor} />
          </>
        )}
      </Card>
    </RowSelectionProvider>
  );
}
