"use client";

import { Copy01, DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-actions";
import { githubUrl } from "@/lib/admin-display";
import { copyText } from "@/lib/clipboard";
import { useMenuAction } from "@/lib/use-menu-action";
import { DropdownMenu, type MenuItem, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
import type { ActionState } from "@/lib/types/action-state";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The learner row kebab — Figma 12489:92372 (pathway) and 12489:91788 (cohort),
 * which are the same five items at the same width.
 *
 * Shared because only the two mutating items differ, and they differ in which
 * action they call rather than in what they say. They arrive as callbacks;
 * `useTransition` stays in here so `pending` disables both of them, which is
 * what the caller would otherwise have to remember.
 *
 * "View profile" is a link when the caller passes `profileHref` — the faculty
 * rosters, to the Student profile — and disabled otherwise: admin has no
 * `/admin/users/[id]` route yet.
 *
 * The faculty roster (Figma 13728:182795) passes neither mutating callback —
 * suspending and removing are admin acts — and passes `submissionsHref`, which
 * adds "View submissions": the learner's queue. An item whose callback is
 * absent is absent, not disabled: a faculty member cannot get the permission,
 * and admin has no submissions page to offer.
 *
 * The callbacks return `ActionState` because they are network calls that can
 * fail; closing the menu and redrawing would otherwise leave the row
 * unchanged with nothing to explain why.
 */
export function LearnerActionsMenu({
  learner,
  profileHref,
  onSuspend,
  onDelete,
  removeLabel = "Remove from pathway",
  submissionsHref,
}: {
  learner: LearnerRow;
  /** Where "View profile" goes; disabled without one. */
  profileHref?: string;
  onSuspend?: () => Promise<ActionState>;
  onDelete?: () => Promise<ActionState>;
  /** Where the faculty menu's "View submissions" goes; the item is absent without one. */
  submissionsHref?: string;
  /**
   * What the destructive item removes the learner FROM, said plainly — the
   * pathway, the cohort, the group. Every caller removes a membership, never
   * the account, and the label has to say which.
   */
  removeLabel?: string;
}) {
  const { pending, error, run } = useMenuAction();
  const copy = (text: string) => () => copyText(text);

  // An absent item is `false` here and filtered out, so the list reads in menu order.
  const offered: (MenuItem | false | undefined)[] = [
    { key: "profile", label: "View profile", href: profileHref, disabled: !profileHref },
    submissionsHref !== undefined && {
      key: "submissions",
      label: "View submissions",
      href: submissionsHref,
    },
    {
      key: "github",
      label: "Github Link",
      trailingIcon: Copy01,
      onSelect: copy(githubUrl(learner.githubHandle)),
    },
    {
      key: "discord",
      label: "Discord Link",
      trailingIcon: Copy01,
      onSelect: copy(learner.discordHandle),
    },
    onSuspend && {
      key: "suspend",
      label: "Suspend user",
      disabled: pending || learner.status === "suspended",
      onSelect: run(onSuspend),
    },
    onDelete && {
      key: "delete",
      label: removeLabel,
      destructive: true,
      disabled: pending,
      onSelect: run(onDelete),
    },
  ];
  const items = offered.filter((item): item is MenuItem => Boolean(item));

  return (
    <>
      <DropdownMenu
        label={`Actions for ${learner.name}`}
        items={items}
        width={186}
        renderTrigger={(props: MenuTriggerProps) => (
          <Button variant="ghost" size="icon-sm" {...props}>
            <DotsVertical />
          </Button>
        )}
      />
      <FormError error={error} className="mt-1 text-right text-xs" />
    </>
  );
}
