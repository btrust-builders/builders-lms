"use client";

import { Copy01, DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-actions";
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
 * "View profile" is disabled on both screens for the same reason: there is no
 * `/admin/users/[id]` route.
 *
 * The callbacks return `ActionState` because they are network calls that can
 * fail; closing the menu and redrawing would otherwise leave the row
 * unchanged with nothing to explain why.
 */
export function LearnerActionsMenu({
  learner,
  onSuspend,
  onDelete,
  removeLabel = "Remove from pathway",
}: {
  learner: LearnerRow;
  onSuspend: () => Promise<ActionState>;
  onDelete: () => Promise<ActionState>;
  /**
   * What the destructive item removes the learner FROM, said plainly — the
   * pathway, the cohort, the group. Every caller removes a membership, never
   * the account, and the label has to say which.
   */
  removeLabel?: string;
}) {
  const { pending, error, run } = useMenuAction();
  const copy = (text: string) => () => void navigator.clipboard?.writeText(text);

  const items: MenuItem[] = [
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
      onSelect: run(onSuspend),
    },
    {
      key: "delete",
      label: removeLabel,
      destructive: true,
      disabled: pending,
      onSelect: run(onDelete),
    },
  ];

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
