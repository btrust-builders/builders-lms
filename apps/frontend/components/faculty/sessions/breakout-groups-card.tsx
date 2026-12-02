import Link from "next/link";
import { Edit02, Folder, Plus } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref } from "@/lib/group-display";
import type { BreakoutResponse } from "@builders-lms/api-types";

/** Faces drawn before "+N", as the comp's stacks show. */
const FACES = 6;

/**
 * "Breakout Groups" — Figma 13728:166643: each group with its size, its
 * facilitator and a stack of its members. A group built on a homegroup links
 * to it.
 *
 * Shuffle Members, the facilitator pencil and "+ Assign facilitator" are drawn
 * disabled: assigning breakouts is the Schedule wizard's, the next slice.
 * Initials rather than the comp's photographs, for the reason in avatar.tsx.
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
          {breakouts.map((group) => {
            const hidden = group.members.length - FACES;
            return (
              <li
                key={group.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-gray-100 bg-gray-50 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  {group.groupSlug ? (
                    <Link
                      href={facultyGroupHref(group.groupSlug)}
                      className="truncate text-sm font-medium text-gray-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
                    >
                      {group.name}
                    </Link>
                  ) : (
                    <span className="truncate text-sm font-medium text-gray-900">{group.name}</span>
                  )}
                  <Badge>{group.members.length}</Badge>
                </div>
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
                  <div className="flex items-center gap-1">
                    <ul aria-label={`${group.name} members`} className="flex -space-x-1">
                      {group.members.slice(0, FACES).map((name, i) => (
                        <li key={`${name}-${i}`}>
                          <Avatar
                            name={name}
                            className="size-6 text-[0.5rem] ring-[1.5px] ring-white"
                          />
                          <span className="sr-only">{name}</span>
                        </li>
                      ))}
                    </ul>
                    {hidden > 0 ? <span className="text-xs text-gray-400">+{hidden}</span> : null}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
