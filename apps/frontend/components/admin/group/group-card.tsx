import Link from "next/link";
import { GroupDiscordSlot } from "@/components/admin/group/group-discord-slot";
import { GroupMemberAvatars } from "@/components/admin/group/group-member-avatars";
import { Edit02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { groupFillLabel, groupFillTone } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/**
 * One tile in the Groups grid — Figma "Group Card" (12489:72464 / 72465),
 * 523.5x196 in a two-up grid.
 *
 * A server component. Every control on it but "View" is drawn and disabled —
 * each needs a picker or an edit surface that does not exist.
 */
export function GroupCard({ group }: { group: GroupRow }) {
  const { name, pathwayTitle, cohortTitle, capacity, memberCount, members, discordChannel } = group;
  return (
    // justify-between plus the grid's items-stretch matches heights across a
    // row without a hardcoded 196px.
    <article className="flex flex-col justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 truncate text-base font-semibold text-gray-900">{name}</h3>
            <Badge tone={groupFillTone(memberCount, capacity)}>
              {groupFillLabel(memberCount, capacity)}
            </Badge>
          </div>
          <p className="truncate text-sm text-gray-500">
            {pathwayTitle} • {cohortTitle}
          </p>
        </div>

        <GroupDiscordSlot channel={discordChannel} groupName={name} />
      </div>

      <div className="flex flex-col gap-3">
        <hr className="border-gray-200" />
        <div className="flex items-center justify-between gap-2">
          <GroupMemberAvatars members={members} total={memberCount} groupName={name} />
          <div className="flex shrink-0 items-center gap-3.5">
            <Button variant="ghost" size="sm" disabled className="px-0 text-secondary-500">
              Auto-assign
            </Button>
            <Link
              href={`/admin/groups/${group.slug}`}
              className="text-sm font-medium text-secondary-500 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
            >
              View
            </Link>
            <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${name}`}>
              <Edit02 className="size-5" />
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
