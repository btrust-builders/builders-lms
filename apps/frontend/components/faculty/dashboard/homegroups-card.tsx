import Link from "next/link";
import { AlertTriangle, Folder } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref, facultyGroupsHref } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/** What the card draws of a group. */
type HomegroupSummary = Pick<GroupRow, "slug" | "name" | "memberCount" | "members">;

/**
 * "Homegroups" — Figma 13728:147707: this faculty member's groups, each with
 * its size and a stack of 24px avatars overlapping by 4px.
 *
 * Not `GroupMemberAvatars`: that is the admin card's 32px stack with an "add
 * member" button, and nothing here adds anyone. The "+N" counts members beyond
 * those shown, from `memberCount` — the comp's "+6" is 15 less nine faces.
 *
 * Initials rather than the comp's photographs, for the reason in avatar.tsx.
 * Manage opens the faculty Homegroups page on this cohort's tab, and each
 * group's name opens that group.
 *
 * `groups: null` is "could not load", kept apart from "none yet" — the
 * notices cards' rule; a failed read drawn as an empty list would tell a
 * teacher their cohort has no homegroups.
 *
 * `title`: Live Sessions draws the same card as "Breakout Groups" (Figma
 * 13728:165587) — a session's breakouts are its cohort's homegroups.
 */
export function HomegroupsCard({
  groups,
  cohortSlug,
  title = "Homegroups",
}: {
  groups: HomegroupSummary[] | null;
  /** The cohort these groups belong to — Manage's tab on the Homegroups page. */
  cohortSlug?: string;
  title?: string;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title={title}
        actions={
          <ButtonLink href={facultyGroupsHref(cohortSlug)} variant="link" size="inline">
            Manage
          </ButtonLink>
        }
        divider
      />
      {groups === null ? (
        <EmptyState
          icon={AlertTriangle}
          message="Could not load homegroups. Refresh to try again."
        />
      ) : groups.length === 0 ? (
        <EmptyState icon={Folder} message="No homegroups yet" />
      ) : (
        <ul className="flex flex-col gap-2">
          {groups.map((group) => {
            const hidden = group.memberCount - group.members.length;
            return (
              <li
                key={group.slug}
                className="flex flex-col gap-1 rounded-xl border border-gray-100 bg-gray-50 p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href={facultyGroupHref(group.slug)}
                    className="text-sm font-medium text-gray-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
                  >
                    {group.name}
                  </Link>
                  <Badge>{group.memberCount}</Badge>
                </div>
                <div className="flex items-center gap-1">
                  <ul aria-label={`${group.name} members`} className="flex -space-x-1">
                    {group.members.map((member) => (
                      <li key={member.id}>
                        <Avatar
                          name={member.name}
                          className="size-6 text-[0.5rem] ring-[1.5px] ring-white"
                        />
                        <span className="sr-only">{member.name}</span>
                      </li>
                    ))}
                  </ul>
                  {hidden > 0 ? <span className="text-xs text-gray-400">+{hidden}</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
