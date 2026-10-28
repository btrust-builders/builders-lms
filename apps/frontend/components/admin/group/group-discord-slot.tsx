import { Discord, Edit02, Link03, X } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * The group card's Discord row — Figma 12489:72465, which draws two variants.
 *
 * Linked shows the channel with edit and unlink controls; unlinked is a
 * call-to-action. Every control here is disabled: linking, editing and
 * unlinking all need a surface this slice does not build, and unlink in
 * particular would be a one-way door without the edit dialog to undo it.
 *
 * `readOnly` (the faculty homegroup card) names the channel without the
 * controls, and says so plainly when there is none — no call-to-action.
 */
export function GroupDiscordSlot({
  channel,
  groupName,
  readOnly = false,
}: {
  channel: string | null;
  groupName: string;
  readOnly?: boolean;
}) {
  if (!channel && readOnly) {
    return (
      <p className="flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm text-gray-500">
        <Link03 className="size-4 shrink-0" />
        No Discord channel linked
      </p>
    );
  }
  if (!channel) {
    return (
      <Button
        variant="secondary"
        size="sm"
        disabled
        className="w-full justify-center border-gray-200 font-normal text-gray-500 shadow-none"
      >
        <Link03 className="size-4" />
        Link discord channel
      </Button>
    );
  }
  return (
    <div className="flex items-center gap-2 rounded-lg border border-gray-300 bg-secondary-25 px-3.5 py-2.5 shadow-xs">
      <Discord className="size-5 shrink-0 text-gray-500" />
      <span className="min-w-0 flex-1 truncate text-sm text-gray-500 underline">#{channel}</span>
      {readOnly ? null : (
        <>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled
            aria-label={`Edit the Discord channel for ${groupName}`}
          >
            <Edit02 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled
            aria-label={`Unlink the Discord channel from ${groupName}`}
          >
            <X className="size-4" />
          </Button>
        </>
      )}
    </div>
  );
}
