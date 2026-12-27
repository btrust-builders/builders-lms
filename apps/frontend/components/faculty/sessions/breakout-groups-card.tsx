import { BreakoutTile } from "@/components/faculty/sessions/breakout-tile";
import { Folder } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref } from "@/lib/group-display";
import type { BreakoutResponse } from "@builders-lms/api-types";

/**
 * "Breakout Groups" — Figma 13728:166643: each group (`BreakoutTile`) with its
 * facilitator and members. A group built on a homegroup links to it.
 *
 * Shuffle Members, the facilitator pencil and "+ Assign facilitator" are drawn
 * disabled: changing a scheduled session's groups is Edit session's, the next
 * slice.
 */
export function BreakoutGroupsCard({ breakouts }: { breakouts: BreakoutResponse[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Breakout Groups"
        actions={
          <Button variant="secondary" size="sm" disabled>
            Shuffle Members
          </Button>
        }
        divider
      />
      {breakouts.length === 0 ? (
        <EmptyState icon={Folder} message="No breakout groups for this session" />
      ) : (
        <ul className="grid grid-cols-3 gap-4">
          {breakouts.map((group) => (
            <BreakoutTile
              key={group.id}
              name={group.name}
              href={group.groupSlug ? facultyGroupHref(group.groupSlug) : undefined}
              facilitator={group.facilitator}
              members={group.members}
              onEdit="disabled"
            />
          ))}
        </ul>
      )}
    </Card>
  );
}
