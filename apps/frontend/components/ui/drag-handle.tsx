"use client";

import { useRef, useState } from "react";
import { DotsGrid } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Reorderable lists — the wizard's curriculum weeks and each week's lecture
 * items (Figma 12489:82037 and 12489:82553).
 *
 * Keyboard first. The handle is a real `<button>`, so it is a tab stop, and
 * ↑/↓ move the row; the move is announced through a polite live region because
 * nothing else tells a screen-reader user that anything happened. That half
 * works everywhere and is the half most drag-and-drop libraries omit.
 *
 * Pointer drag is HTML5 `draggable`, which is enough here: the admin section is
 * a desktop design — `AdminShell` drops the sidebar below `lg` rather than
 * adapting — and HTML5 DnD has no touch support. If the admin screens ever go
 * responsive this needs to become pointer events.
 *
 * `onDragOver` must `preventDefault()` or the browser never fires `drop`.
 */
export function useReorder(count: number, onMove: (from: number, to: number) => void) {
  const dragging = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const move = (from: number, to: number, label: string) => {
    if (to < 0 || to >= count) return;
    onMove(from, to);
    setAnnouncement(`${label} moved to position ${to + 1} of ${count}`);
  };

  function handleProps(index: number, label: string) {
    return {
      draggable: true,
      "aria-label": `Reorder ${label}. Position ${index + 1} of ${count}. Use the up and down arrow keys to move it.`,
      onDragStart: (event: React.DragEvent) => {
        dragging.current = index;
        // Firefox will not start a drag without data on the transfer.
        event.dataTransfer.setData("text/plain", String(index));
        event.dataTransfer.effectAllowed = "move";
      },
      onDragEnd: () => {
        dragging.current = null;
        setOver(null);
      },
      onKeyDown: (event: React.KeyboardEvent) => {
        const delta = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
        if (!delta) return;
        event.preventDefault();
        move(index, index + delta, label);
      },
    };
  }

  function rowProps(index: number) {
    return {
      onDragOver: (event: React.DragEvent) => {
        if (dragging.current === null) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        setOver(index);
      },
      onDragLeave: () => setOver((o) => (o === index ? null : o)),
      onDrop: (event: React.DragEvent) => {
        event.preventDefault();
        const from = dragging.current;
        dragging.current = null;
        setOver(null);
        if (from !== null && from !== index) onMove(from, index);
      },
      "data-drop-target": over === index ? "" : undefined,
    };
  }

  const liveRegion = (
    <p aria-live="polite" className="sr-only">
      {announcement}
    </p>
  );

  return { handleProps, rowProps, liveRegion };
}

export interface DragHandleProps extends React.ComponentProps<"button"> {
  className?: string;
}

/** The grip itself. Everything behavioural comes from `useReorder`. */
export function DragHandle({ className, ...props }: DragHandleProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex size-6 shrink-0 cursor-grab items-center justify-center rounded-sm text-gray-300",
        "hover:text-gray-500 active:cursor-grabbing",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
        className,
      )}
      {...props}
    >
      <DotsGrid aria-hidden="true" />
    </button>
  );
}
