import { GroupDiscordSlot } from "@/components/admin/group/group-discord-slot";
import { GroupMemberAvatars } from "@/components/admin/group/group-member-avatars";
import { Settings04 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { facultyGroupHref, groupFillLabel, groupFillTone } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/**
 * One homegroup on the faculty Homegroups page — Figma "Group Cards" as
 * instanced on 13728:149710: name and "pathway • cohort" with Manage, the
 * Discord channel, the members' average progress, and the member avatars over
 * the seats pill.
 *
 * Manage opens the group's faculty page (read-only). The Discord row is the
 * admin card's slot, read-only: a channel name is stored, not a URL, so there
 * is no "Open discord" to follow. No mentors pill — no mentor is assigned to a
 * group, only to a cohort. The avatars' add button stays disabled, as on the
 * admin card: changing a group is an admin act.
 */
export function HomegroupCard({ group }: { group: GroupRow }) {
  const { name, pathwayTitle, cohortTitle, capacity, memberCount, members, discordChannel } = group;
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="truncate text-base font-semibold text-gray-900">{name}</h3>
          <p className="truncate text-sm text-gray-500">
            {pathwayTitle} • {cohortTitle}
          </p>
        </div>
        <ButtonLink
          href={facultyGroupHref(group.slug)}
          variant="link"
          size="inline"
          aria-label={`Manage ${name}`}
        >
          Manage
          <Settings04 className="size-5" />
        </ButtonLink>
      </div>

      <GroupDiscordSlot channel={discordChannel} groupName={name} readOnly />

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-gray-600">Group progress</span>
          <span className="font-medium text-gray-500">{group.averageProgress}%</span>
        </div>
        <ProgressBar value={group.averageProgress} label={`${name} average progress`} />
      </div>

      <div className="flex flex-col gap-3">
        <hr className="border-gray-200" />
        <div className="flex items-center gap-2">
          <GroupMemberAvatars members={members} total={memberCount} groupName={name} />
          <Badge tone={groupFillTone(memberCount, capacity)}>
            {groupFillLabel(memberCount, capacity)}
          </Badge>
        </div>
      </div>
    </article>
  );
}
