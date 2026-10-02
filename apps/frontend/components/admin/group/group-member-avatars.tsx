import { Plus } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { GroupMemberRef } from "@/lib/types/groups";

/**
 * The group card's footer-left: overlapping member avatars, an overflow disc,
 * and a dashed add button — Figma 12489:72465.
 *
 * A near-twin of `components/admin/cohort/cohort-faculty-group.tsx`, and
 * deliberately not shared with it. Six things differ — the payload, the avatar
 * size, the ring width, the overflow disc (which that one has no need of), the
 * trailing count copy (a group's count lives in its pill instead), and the
 * disc size. What the two genuinely share is a four-class idiom, `flex
 * -space-x-2` plus a white ring, not a component; the config object would be
 * longer than either implementation.
 *
 * The dashed `+` is an add affordance, so it is a disabled `Button` rather
 * than a styled span — adding members needs a picker this slice does not build.
 */
export function GroupMemberAvatars({
  members,
  total,
  groupName,
}: {
  members: readonly GroupMemberRef[];
  total: number;
  groupName: string;
}) {
  // `members` arrives capped at what the row draws (`GROUP_AVATARS` in the
  // backend); everyone else is the overflow disc.
  const overflow = total - members.length;
  return (
    <div className="flex items-center gap-2">
      {members.length > 0 ? (
        <ul className="flex -space-x-2">
          {members.map((member) => (
            <li key={member.id}>
              <Avatar name={member.name} className="size-8 text-xs ring-[1.5px] ring-white" />
            </li>
          ))}
          {overflow > 0 ? (
            <li>
              {/* `+N`, not initials: there is no one person to take them from. */}
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-600 ring-[1.5px] ring-white"
              >
                +{overflow}
              </span>
            </li>
          ) : null}
        </ul>
      ) : null}
      <Button
        variant="secondary"
        size="icon-sm"
        disabled
        className="rounded-full border-dashed shadow-none"
        aria-label={`Add members to ${groupName}`}
      >
        <Plus className="size-4" />
      </Button>
    </div>
  );
}
