import { GroupTile, MemberStack } from "@/components/faculty/group/group-tile";
import { Edit02, Folder, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref } from "@/lib/group-display";
import type { BreakoutResponse } from "@builders-lms/api-types";

/** Faces drawn before "+N", as the comp's stacks show. */
const FACES = 6;

/**
 * "Breakout Groups" — Figma 13728:166643: each group (`GroupTile`) with its
 * facilitator and its `MemberStack`. A group built on a homegroup links to it.
 *
 * Shuffle Members, the facilitator pencil and "+ Assign facilitator" are drawn
 * disabled: assigning breakouts is the Schedule wizard's, the next slice.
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
            <GroupTile
              key={group.id}
              name={group.name}
              href={group.groupSlug ? facultyGroupHref(group.groupSlug) : undefined}
              count={group.members.length}
              className="gap-3"
            >
              {group.facilitator ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-gray-500">
                    Facilitator: {group.facilitator}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="size-6"
                    aria-label={`Change ${group.name}'s facilitator`}
                    disabled
                  >
                    <Edit02 className="size-4" />
                  </Button>
                </div>
              ) : (
                <Button variant="link" size="inline" className="self-start text-xs" disabled>
                  <Plus className="size-4" />
                  Assign facilitator
                </Button>
              )}
              {group.members.length === 0 ? (
                <p className="text-xs text-gray-400">No members</p>
              ) : (
                <MemberStack
                  label={`${group.name} members`}
                  names={group.members.slice(0, FACES)}
                  total={group.members.length}
                />
              )}
            </GroupTile>
          ))}
        </ul>
      )}
    </Card>
  );
}
