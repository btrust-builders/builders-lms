import { GroupTile, MemberStack } from "@/components/faculty/group/group-tile";
import { AlertTriangle, Folder } from "@/components/icons";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref, facultyGroupsHref } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/** What the card draws of a group. */
type HomegroupSummary = Pick<GroupRow, "slug" | "name" | "memberCount" | "members">;

/**
 * "Homegroups" — Figma 13728:147707: this faculty member's groups, each a
 * `GroupTile` with its `MemberStack`.
 *
 * Not `GroupMemberAvatars`: that is the admin card's 32px stack with an "add
 * member" button, and nothing here adds anyone. The "+N" counts members beyond
 * those shown, from `memberCount` — the comp's "+6" is 15 less nine faces.
 *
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
          {groups.map((group) => (
            <GroupTile
              key={group.slug}
              name={group.name}
              href={facultyGroupHref(group.slug)}
              count={group.memberCount}
            >
              <MemberStack
                label={`${group.name} members`}
                names={group.members.map((member) => member.name)}
                total={group.memberCount}
              />
            </GroupTile>
          ))}
        </ul>
      )}
    </Card>
  );
}
