import { GroupTile, MemberStack } from "@/components/faculty/group/group-tile";
import { Edit02, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";

/** Faces drawn before "+N", as the comp's stacks show. */
const FACES = 6;

/**
 * One breakout group — Figma 13728:166643 (a session's Breakout Groups),
 * 13728:177846 (the wizard's Group Preview) and 13728:178812 (Review): its
 * name and count (`GroupTile`), its facilitator, and its `MemberStack`.
 *
 * `onEdit` is the facilitator pencil (or "+ Assign facilitator" with none):
 * a handler where it works, `"disabled"` where it is drawn but not yet a write,
 * omitted where the comp draws no control at all.
 */
export function BreakoutTile({
  name,
  href,
  facilitator,
  members,
  onEdit,
  className,
}: {
  name: string;
  href?: string;
  facilitator: string | null;
  /** Member names, in order. */
  members: readonly string[];
  onEdit?: (() => void) | "disabled";
  className?: string;
}) {
  const edit = typeof onEdit === "function" ? onEdit : undefined;
  return (
    <GroupTile name={name} href={href} count={members.length} className={className ?? "gap-3"}>
      {facilitator ? (
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs text-gray-500">Facilitator: {facilitator}</span>
          {onEdit && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6"
              aria-label={`Change ${name}'s facilitator`}
              disabled={!edit}
              onClick={edit}
            >
              <Edit02 className="size-4" />
            </Button>
          )}
        </div>
      ) : onEdit ? (
        <Button
          variant="link"
          size="inline"
          className="self-start text-xs"
          disabled={!edit}
          onClick={edit}
        >
          <Plus className="size-4" />
          Assign facilitator
        </Button>
      ) : (
        <span className="text-xs text-gray-500">No facilitator</span>
      )}
      {members.length === 0 ? (
        <p className="text-xs text-gray-400">No members</p>
      ) : (
        <MemberStack label={`${name} members`} names={members.slice(0, FACES)} total={members.length} />
      )}
    </GroupTile>
  );
}
