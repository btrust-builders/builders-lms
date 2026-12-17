import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * One group as the faculty cards draw it — the dashboard's homegroups (Figma
 * 13728:147707) and a session's Breakout Groups (13728:166643): its name,
 * linked to its page when it has one, its size, and whatever the card adds
 * below (a facilitator line, a `MemberStack`).
 */
export function GroupTile({
  name,
  href,
  count,
  className,
  children,
}: {
  name: string;
  href?: string;
  count: number;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-xl border border-gray-100 bg-gray-50 p-4",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        {href ? (
          <Link
            href={href}
            className="truncate text-sm font-medium text-gray-900 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
          >
            {name}
          </Link>
        ) : (
          <span className="truncate text-sm font-medium text-gray-900">{name}</span>
        )}
        <Badge>{count}</Badge>
      </div>
      {children}
    </li>
  );
}

/**
 * A group's members as 24px avatars overlapping by 4px, then "+N" for those
 * not drawn. Initials rather than the comp's photographs, for the reason in
 * avatar.tsx.
 *
 * `names` are the faces to draw; `total` is the group's size, so "+N" counts
 * the rest even when the caller only has the first few names.
 */
export function MemberStack({
  label,
  names,
  total,
}: {
  /** The list's accessible name — "Homegroup A members". */
  label: string;
  names: readonly string[];
  total: number;
}) {
  const hidden = total - names.length;
  return (
    <div className="flex items-center gap-1">
      <ul aria-label={label} className="flex -space-x-1">
        {names.map((name, i) => (
          // By position: two members can share a name.
          <li key={i}>
            <Avatar name={name} className="size-6 text-[0.5rem] ring-[1.5px] ring-white" />
            <span className="sr-only">{name}</span>
          </li>
        ))}
      </ul>
      {hidden > 0 ? <span className="text-xs text-gray-400">+{hidden}</span> : null}
    </div>
  );
}
