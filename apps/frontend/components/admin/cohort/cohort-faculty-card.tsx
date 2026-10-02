import { CohortFacultyMenu } from "@/components/admin/cohort/cohort-menus";
import { FacultyTile } from "@/components/admin/faculty-tile";
import { Plus, UserPlus02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { FacultyPerson } from "@/lib/types/faculty";

/**
 * "Faculty Contact Card" — Figma 12489:90473, a two-column grid of tiles.
 *
 * The person block is `FacultyTile`, shared with the pathway overview's
 * vertical list; only the container and the header differ, which is why the
 * tile takes a `layout` and the card is not shared.
 *
 * Bulk actions is a disabled BUTTON rather than a menu with disabled items:
 * the tiles have no checkboxes, so there is no selection for any bulk item to
 * act on, and a menu opening onto permanently dead items is worse than a
 * control that reads unavailable. Flagged to the designer.
 */
export function CohortFacultyCard({
  cohortSlug,
  faculty,
}: {
  cohortSlug: string;
  faculty: FacultyPerson[];
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Faculty Contact Card"
        badge={<Badge>{faculty.length}</Badge>}
        actions={
          <>
            <Button variant="secondary" size="sm" disabled>
              Bulk actions
            </Button>
            <Button variant="secondary" size="sm" disabled>
              <Plus className="size-4" />
              Add Faculty
            </Button>
          </>
        }
        divider
      />
      {faculty.length === 0 ? (
        <EmptyState icon={UserPlus02} message="No faculty added" />
      ) : (
        <ul className="grid grid-cols-2 items-start gap-4">
          {faculty.map((person) => (
            <FacultyTile
              key={person.id}
              person={person}
              layout="tile"
              actions={
                <>
                  {/* No messaging surface exists anywhere in the repo. */}
                  <Button variant="secondary" size="sm" disabled>
                    Send Message
                  </Button>
                  <CohortFacultyMenu cohortSlug={cohortSlug} person={person} />
                </>
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
