import { Edit02, Trash01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { GroupRow } from "@/lib/types/groups";

/**
 * The faculty group page's title block — Figma 13728:182841: the group's
 * name over "pathway • cohort", with Edit and Delete drawn disabled (changing
 * a group is an admin act; the admin `GroupHeader`'s Delete is live, so it is
 * not reused here).
 */
export function GroupTitle({ group }: { group: GroupRow }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="truncate font-display text-display-xs font-semibold text-gray-900">
          {group.name}
        </h1>
        <p className="truncate text-sm text-gray-900">
          {group.pathwayTitle} • {group.cohortTitle}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button variant="secondary" size="icon" disabled aria-label={`Edit ${group.name}`}>
          <Edit02 className="size-5" />
        </Button>
        <Button variant="secondary" size="sm" disabled className="text-red-700">
          <Trash01 />
          Delete
        </Button>
      </div>
    </div>
  );
}
