"use client";

import { useTransition } from "react";
import { useSelection } from "@/components/admin/row-selection-context";
import {
  addExternalLinkAction,
  deleteLearnersAction,
  exportLearnersAction,
  addWeekItemAction,
  deleteLearnerAction,
  deleteWeekAction,
  deleteWeekItemAction,
  duplicateWeekAction,
  duplicateWeekItemAction,
  publishPathwayAction,
  suspendLearnerAction,
} from "@/app/actions/pathways";
import {
  AnnotationQuestion,
  BookOpen01,
  Calendar,
  ChevronDown,
  Copy01,
  Discord,
  DotsVertical,
  Dotpoints01,
  Download01,
  File02,
  GamingPad02,
  Link03,
  Plus,
  Send01,
  Trash01,
  UsersRight,
  VideoRecorder,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  type MenuItem,
  type MenuTriggerProps,
} from "@/components/ui/dropdown-menu";
import type { ExternalLinkKind } from "@/lib/mock/pathways";
import type { PathwayLearner } from "@/lib/types/pathways";
import type { EngagementMode } from "@/lib/validation/pathway-options";

/**
 * Every dropdown menu on the pathway detail screens, in one module.
 *
 * One file, and one client boundary, because the four screens that host these
 * — `overview-tab`, `curriculum-tab`, `learners-tab` and `pathway-header` — are
 * all server components. A menu's items carry `onSelect` callbacks and icon
 * component references, neither of which crosses the RSC boundary, so the
 * *trigger* has to be the client thing. That is the same shape as
 * `PostNoticeButton` and `InviteUsersButton`, and their docblocks say why.
 *
 * Each export below is an item list and one `<DropdownMenu>` — deliberately no
 * layout, no styling and no `className`. That is what keeps seven menus from
 * becoming seven components; anything visual belongs in the primitive.
 *
 * Items that mutate go through the server actions in `app/actions/pathways.ts`,
 * which write to the fixtures exactly as `addNotice` and `addPathway` do. The
 * handful that stay disabled are the ones nothing can express yet — each needs
 * either a route, a picker dialog or a file that does not exist.
 */

/**
 * The kebab every row menu hangs off, and the labelled secondary button the
 * rest use. Both take the accessible name from the menu's own `label`, which
 * `DropdownMenu` forwards — so it is written once per menu, not twice.
 */
const kebab = (props: MenuTriggerProps) => (
  <Button variant="ghost" size="icon-sm" {...props}>
    <DotsVertical />
  </Button>
);

const secondary =
  (children: React.ReactNode) =>
  // Called by DropdownMenu, not rendered as an element — a render function.
  function SecondaryTrigger(props: MenuTriggerProps) {
    return (
      <Button variant="secondary" size="sm" {...props}>
        {children}
      </Button>
    );
  };

export function WeekActionsMenu({
  pathwayId,
  weekId,
  label,
}: {
  pathwayId: string;
  weekId: string;
  label: string;
}) {
  const [pending, start] = useTransition();
  const items: MenuItem[] = [
    {
      key: "edit",
      label: "Edit week",
      // Editing a week is the Create wizard's curriculum step; there is no
      // edit-in-place surface on this screen yet.
      disabled: true,
    },
    {
      key: "duplicate",
      label: "Duplicate week",
      disabled: pending,
      onSelect: () => start(() => duplicateWeekAction(pathwayId, weekId)),
    },
    {
      key: "delete",
      label: "Delete week",
      destructive: true,
      disabled: pending,
      onSelect: () => start(() => deleteWeekAction(pathwayId, weekId)),
    },
  ];
  return (
    <DropdownMenu
      label={`Actions for ${label}`}
      items={items}
      width={280}
      renderTrigger={kebab}
    />
  );
}

export function ItemActionsMenu({
  pathwayId,
  weekId,
  itemId,
  title,
}: {
  pathwayId: string;
  weekId: string;
  itemId: string;
  title: string;
}) {
  const [pending, start] = useTransition();
  const items: MenuItem[] = [
    { key: "edit", label: "Edit lecture", disabled: true },
    {
      key: "duplicate",
      label: "Duplicate lecture",
      disabled: pending,
      onSelect: () => start(() => duplicateWeekItemAction(pathwayId, weekId, itemId)),
    },
    {
      key: "preview",
      label: "Preview lecture",
      href: `/admin/pathways/${pathwayId}/content/${itemId}`,
    },
    {
      key: "delete",
      label: "Delete lecture",
      destructive: true,
      disabled: pending,
      onSelect: () => start(() => deleteWeekItemAction(pathwayId, weekId, itemId)),
    },
  ];
  return (
    <DropdownMenu
      label={`Actions for ${title}`}
      items={items}
      width={280}
      renderTrigger={kebab}
    />
  );
}

/** The four item kinds the design offers, in its own order and glyphs. */
const ITEM_KINDS = [
  { label: "Study materials", icon: File02 },
  { label: "Discussion questions", icon: AnnotationQuestion },
  { label: "Weekly gameplan", icon: GamingPad02 },
  { label: "Assignments", icon: Dotpoints01 },
] as const;

export function AddItemsMenu({
  pathwayId,
  weekId,
  label,
}: {
  pathwayId: string;
  weekId: string;
  label: string;
}) {
  const [pending, start] = useTransition();
  return (
    <DropdownMenu
      label={`Add items to ${label}`}
      width={237}
      items={ITEM_KINDS.map(({ label, icon }) => ({
        key: label,
        label,
        icon,
        disabled: pending,
        onSelect: () => start(() => addWeekItemAction(pathwayId, weekId, label)),
      }))}
      renderTrigger={secondary(
        <>
          <Plus className="size-4" />
          Add items
        </>,
      )}
    />
  );
}

export function LearnerActionsMenu({
  pathwayId,
  learner,
}: {
  pathwayId: string;
  learner: PathwayLearner;
}) {
  const [pending, start] = useTransition();
  const copy = (text: string) => () => void navigator.clipboard?.writeText(text);
  const items: MenuItem[] = [
    // No /admin/users/[id] route exists.
    { key: "profile", label: "View profile", disabled: true },
    {
      key: "github",
      label: "Github Link",
      trailingIcon: Copy01,
      onSelect: copy(`https://github.com/${learner.githubHandle}`),
    },
    {
      key: "discord",
      label: "Discord Link",
      trailingIcon: Copy01,
      onSelect: copy(learner.discordHandle),
    },
    {
      key: "suspend",
      label: "Suspend user",
      disabled: pending || learner.status === "suspended",
      onSelect: () => start(() => suspendLearnerAction(pathwayId, learner.id)),
    },
    {
      key: "delete",
      label: "Delete user",
      destructive: true,
      disabled: pending,
      onSelect: () => start(() => deleteLearnerAction(pathwayId, learner.id)),
    },
  ];
  return (
    <DropdownMenu
      label={`Actions for ${learner.name}`}
      items={items}
      width={186}
      renderTrigger={kebab}
    />
  );
}

export function ExternalLinkMenu({
  pathwayId,
  mode,
}: {
  pathwayId: string;
  mode: EngagementMode;
}) {
  const [pending, start] = useTransition();
  const add = (kind: ExternalLinkKind) => () =>
    start(() => addExternalLinkAction(pathwayId, mode, kind));
  return (
    <DropdownMenu
      label="Add an external link"
      width={213}
      align="start"
      items={[
        {
          key: "discord",
          label: "Discord link",
          icon: Discord,
          disabled: pending,
          onSelect: add("discord"),
        },
        {
          key: "video",
          label: "Video Call Session",
          icon: VideoRecorder,
          disabled: pending,
          onSelect: add("video-call"),
        },
        {
          key: "other",
          label: "Other link",
          icon: Link03,
          disabled: pending,
          onSelect: add("other"),
        },
      ]}
      renderTrigger={secondary(
        <>
          <Plus className="size-4" />
          Add
        </>,
      )}
    />
  );
}

export function PublishMenu({ pathwayId }: { pathwayId: string }) {
  const [pending, start] = useTransition();
  return (
    <DropdownMenu
      label="Publish options"
      width={213}
      items={[
        {
          key: "instant",
          label: "Instant publish",
          icon: Send01,
          disabled: pending,
          onSelect: () => start(() => publishPathwayAction(pathwayId)),
        },
        // Drawn with its glyph, as the comp has it. Disabled because choosing a
        // date needs a picker dialog that does not exist yet.
        { key: "schedule", label: "Schedule publish date", icon: Calendar, disabled: true },
      ]}
      renderTrigger={(props) => (
        <Button variant="secondary" size="icon" {...props}>
          <DotsVertical />
        </Button>
      )}
    />
  );
}

/** Hand text to the browser as a download. The format is the server's business. */
function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Bulk actions on the learners table — Figma 12489:92313.
 *
 * Reads the ticked rows from `RowSelectionProvider`, which exists because the
 * button sits in the card header while the checkboxes live in the table.
 *
 * Two of the four items work. Export asks the server for CSV text and hands it
 * to the browser — no file storage needed, and no round trip of bytes. Delete
 * goes through the fixtures like every other write here.
 * Assign pathway and Change role each need a value, so they need a picker
 * dialog, and they stay disabled until there is one.
 */
export function BulkActionsMenu({ pathwayId }: { pathwayId: string }) {
  const { selected, clear } = useSelection();
  const [pending, start] = useTransition();
  const count = selected.size;
  const none = count === 0;

  return (
    <DropdownMenu
      label="Bulk actions"
      width={280}
      items={[
        { key: "assign", label: "Assign pathway", icon: BookOpen01, disabled: true },
        { key: "role", label: "Change role", icon: UsersRight, disabled: true },
        {
          key: "export",
          label: "Export data",
          icon: Download01,
          separatorBefore: true,
          disabled: none || pending,
          onSelect: () =>
            start(async () => {
              const csv = await exportLearnersAction([...selected]);
              downloadText(csv, `learners-${pathwayId}.csv`, "text/csv;charset=utf-8");
            }),
        },
        {
          key: "delete",
          label: "Delete users",
          icon: Trash01,
          destructive: true,
          disabled: none || pending,
          onSelect: () =>
            start(async () => {
              await deleteLearnersAction(pathwayId, [...selected]);
              clear();
            }),
        },
      ]}
      renderTrigger={(props) => (
        <Button variant="secondary" size="sm" {...props}>
          {/* The count is ours, not the comp's: a bulk menu whose items are
              disabled for no visible reason is worse than one that says why. */}
          {count > 0 ? `Bulk actions (${count})` : "Bulk actions"}
          <ChevronDown className="size-5" />
        </Button>
      )}
    />
  );
}
