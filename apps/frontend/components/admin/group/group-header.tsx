import { DeleteGroupButton } from "@/components/admin/group/delete-group-button";
import { Edit02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { groupFillLabel, groupFillTone } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/**
 * The block above the roster on the group detail page — Figma 12489:91120.
 *
 * Supplies the page's `<h1>`, because `AdminTopbar` renders none in `back`
 * mode. The pencil is drawn and disabled: no edit-group surface exists.
 */
export function GroupHeader({ group, memberCount }: { group: GroupRow; memberCount: number }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          {/* The token is Semibold; the comp's Display xs here is Medium. */}
          <h1 className="font-display text-display-xs font-medium text-gray-900">{group.name}</h1>
          <Badge tone={groupFillTone(memberCount, group.capacity)}>
            {groupFillLabel(memberCount, group.capacity)}
          </Badge>
        </div>
        <p className="text-sm text-gray-500">
          {group.pathwayTitle} • {group.cohortTitle}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button variant="secondary" size="icon" disabled aria-label="Edit group">
          <Edit02 className="size-5" />
        </Button>
        <DeleteGroupButton
          groupSlug={group.slug}
          groupName={group.name}
          memberCount={memberCount}
          cohortTitle={group.cohortTitle}
        />
      </div>
    </div>
  );
}
