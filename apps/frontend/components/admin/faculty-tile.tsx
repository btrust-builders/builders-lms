import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import type { FacultyPerson, FacultyStatus } from "@/lib/types/faculty";
import { cn } from "@/lib/utils";

/**
 * One faculty member — Figma 12489:80605 (the pathway overview's vertical
 * list) and 12489:90473 (the cohort detail's two-column grid).
 *
 * The person block is the same on both: avatar, name, status badge, handle,
 * role and when they were added. Only the chrome around it differs, so that is
 * the `layout` discriminant and nothing else is. The card headers, the grid and
 * the empty states stay with their own screens — parameterising *those* is the
 * pattern overview-tab.tsx's own docblock rejects.
 *
 * A server component, and it stays one: the actions arrive as an element the
 * parent built, not as a callback, so nothing here needs a client boundary.
 */
const TONES: Record<FacultyStatus, BadgeTone> = { Active: "green", Inactive: "gray" };

export function FacultyTile({
  person,
  layout,
  actions,
}: {
  person: FacultyPerson;
  /** `row` for the pathway list, `tile` for the cohort grid. */
  layout: "row" | "tile";
  actions?: React.ReactNode;
}) {
  const tile = layout === "tile";
  return (
    <li
      className={cn(
        "flex items-center gap-3",
        tile && "rounded-lg border border-gray-200 p-4",
      )}
    >
      <Avatar name={person.name} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-gray-900">
          <span className="truncate">{person.name}</span>
          {/* Looked up, not hardcoded green: a fixture saying "Inactive" used
              to render a green Inactive pill. */}
          <Badge tone={TONES[person.status]}>{person.status}</Badge>
        </p>
        <p className="truncate text-xs text-gray-400">{person.handle}</p>
        {tile ? (
          <p className="mt-1 flex items-center gap-2 text-xs text-gray-400">
            <Badge tone="gray">{person.role}</Badge>
            <span className="truncate">Added: {person.addedOn}</span>
          </p>
        ) : (
          <p className="truncate text-xs text-gray-400">
            {person.role} · Added {person.addedOn}
          </p>
        )}
      </div>
      {actions}
    </li>
  );
}
