"use client";

import { useTransition } from "react";
import { Copy01, DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type MenuItem, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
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
 */
export function LearnerActionsMenu({
  learner,
  onSuspend,
  onDelete,
}: {
  learner: LearnerRow;
  onSuspend: () => void | Promise<void>;
  onDelete: () => void | Promise<void>;
}) {
  const [pending, start] = useTransition();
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
      onSelect: () => start(() => void onSuspend()),
    },
    {
      key: "delete",
      label: "Delete user",
      destructive: true,
      disabled: pending,
      onSelect: () => start(() => void onDelete()),
    },
  ];

  return (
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
  );
}
