"use client";

import { DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type MenuItem, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
import { sessionHref } from "@/lib/live-session-display";

/**
 * A Past Sessions row's kebab — Figma 13728:165287 draws it with no contents;
 * here it holds what a row can do today: open the session, and open its
 * recording when there is one. The table around it stays a server component.
 */
export function PastSessionMenu({
  sessionId,
  title,
  recordingUrl,
}: {
  sessionId: string;
  title: string;
  recordingUrl: string | null;
}) {
  const items: MenuItem[] = [
    { key: "details", label: "View details", href: sessionHref(sessionId) },
    ...(recordingUrl ? [{ key: "recording", label: "Open recording", href: recordingUrl }] : []),
  ];
  return (
    <DropdownMenu
      label={`Actions for ${title}`}
      items={items}
      width={186}
      align="end"
      renderTrigger={(props: MenuTriggerProps) => (
        <Button variant="ghost" size="icon-sm" {...props}>
          <DotsVertical />
        </Button>
      )}
    />
  );
}
