"use client";

import { useCallback, useEffect, useId, useState } from "react";
import Link from "next/link";
import type { IconProps } from "@/components/icons";
import { cn } from "@/lib/utils";

export interface MenuItem {
  key: string;
  label: string;
  /** 16px leading glyph, where the design gives one. */
  icon?: React.ComponentType<IconProps>;
  /** Rendered after the label — the copy glyph on the learner menu's link items. */
  trailingIcon?: React.ComponentType<IconProps>;
  onSelect?: () => void;
  /** Use instead of `onSelect` when the item is a navigation. */
  href?: string;
  /** Red. The design always puts these last, and always rules them off. */
  destructive?: boolean;
  /**
   * Draw a rule above this item. Implied by `destructive`; set it explicitly
   * for the other groupings — Bulk actions rules off Export data too.
   */
  separatorBefore?: boolean;
  disabled?: boolean;
}

export interface MenuTriggerProps {
  id: string;
  /** The menu's `label`, so a trigger need not restate its own name. */
  "aria-label": string;
  popoverTarget: string;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string;
  style: React.CSSProperties;
  onKeyDown: (event: React.KeyboardEvent) => void;
}

export interface DropdownMenuProps {
  /** Accessible name for the menu — "Actions for Week 1", "Bulk actions". */
  label: string;
  items: readonly MenuItem[];
  /** Figma gives each menu a fixed width. */
  width?: number;
  /** Which trigger edge the panel lines up with. */
  align?: "start" | "end";
  renderTrigger: (props: MenuTriggerProps) => React.ReactNode;
}

const ITEM_SELECTOR = '[role="menuitem"]:not(:disabled)';

/**
 * Whether the browser can place the panel itself. Cannot change at runtime, so
 * it is read once rather than on every open.
 */
const ANCHOR_SUPPORTED = typeof CSS !== "undefined" && CSS.supports("position-anchor: --a");

/**
 * Dropdown menu, on the native Popover API.
 *
 * `popover="auto"` does most of the work, the same bargain
 * `components/ui/dialog.tsx` strikes with `<dialog>`: the platform gives the top
 * layer, light dismiss on outside click, Escape, focus return to the trigger,
 * and the guarantee that only one auto popover is open at a time — which matters
 * when a table renders one of these per row.
 *
 * The top layer is the requirement, not a nicety. A menu in this section has
 * three clipping ancestors: `components/ui/table.tsx` wraps every table in
 * `overflow-x-auto` (which computes `overflow-y: auto`), the learners and users
 * cards add `overflow-hidden`, and `admin-shell.tsx` makes the content column
 * the scroll container. An absolutely-positioned menu is cut off by the first of
 * those; a top-layer one is clipped by none of them.
 *
 * Written out below, because the platform gives none of it: the menu role, focus
 * moving into the panel on open, arrow-key navigation, and closing when focus
 * tabs out. There is deliberately NO typeahead — the longest menu here is five
 * items, APG lists it as optional, and it is the part that most reliably ships
 * subtly wrong.
 *
 * Items are found by querying the panel rather than through a ref array. The
 * panel has a known id, the query only ever runs from an event handler, and it
 * keeps the component clear of the refs-during-render rule that a render prop
 * otherwise walks straight into.
 */
export function DropdownMenu({
  label,
  items,
  width,
  align = "end",
  renderTrigger,
}: DropdownMenuProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const menuId = `menu-${uid}`;
  const triggerId = `${menuId}-trigger`;
  const anchor = `--anchor-${uid}`;
  const [open, setOpen] = useState(false);
  /**
   * The panel element always exists — `aria-controls` needs a stable id and
   * `showPopover()` needs something to show — but its contents wait until the
   * menu is first opened. A table renders one of these per row, and an unopened
   * panel is 1 DOM node instead of ~25. Measured on a full learners page: 3,646
   * nodes down to 174.
   */
  const [mounted, setMounted] = useState(false);

  const itemsIn = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(ITEM_SELECTOR)];

  const focusEdge = (edge: "first" | "last") => {
    const panel = document.getElementById(menuId);
    const found = panel ? itemsIn(panel) : [];
    if (found.length === 0) return;
    (edge === "first" ? found[0] : found[found.length - 1]).focus();
  };

  // Memoised because the scroll/resize effect depends on it; without that the
  // listeners would be torn down and re-added on every render.
  const close = useCallback(() => {
    document.getElementById(menuId)?.hidePopover();
  }, [menuId]);

  /**
   * ArrowUp on the trigger opens the menu at its last item.
   *
   * The wanted end is stashed on the panel element rather than queued as a
   * second `requestAnimationFrame`: `showPopover()` fires `beforetoggle`
   * synchronously, so the panel already schedules a focus call, and a second
   * one worked only because rAF happens to run callbacks in order. A dataset
   * entry also keeps this out of a ref, which a render prop cannot read from.
   */
  function onTriggerKeyDown(event: React.KeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const panel = document.getElementById(menuId);
    if (!panel) return;
    panel.dataset.openEdge = event.key === "ArrowUp" ? "last" : "first";
    panel.showPopover();
  }

  function onPanelKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const found = itemsIn(event.currentTarget);
    if (found.length === 0) return;

    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      (event.key === "Home" ? found[0] : found[found.length - 1]).focus();
      return;
    }
    const delta = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const at = found.indexOf(document.activeElement as HTMLElement);
    // Wrapping, matching the roving tabindex in components/ui/chip-group.tsx.
    found[(at + delta + found.length) % found.length].focus();
  }

  /** Hand-place the panel when the browser cannot. One-shot, on open. */
  function placeFallback() {
    const el = document.getElementById(menuId);
    const trigger = document.getElementById(triggerId);
    if (ANCHOR_SUPPORTED || !el || !trigger) return;
    const t = trigger.getBoundingClientRect();
    const p = el.getBoundingClientRect();
    const below = t.bottom + 4;
    const flip = below + p.height > window.innerHeight && t.top - 4 - p.height > 0;
    el.style.position = "fixed";
    el.style.margin = "0";
    el.style.top = `${flip ? t.top - 4 - p.height : below}px`;
    el.style.left = `${align === "end" ? Math.max(8, t.right - p.width) : t.left}px`;
  }

  /**
   * Close on scroll rather than reposition — one line instead of a rAF loop,
   * and what a native menu does anyway. Capture phase is mandatory: the thing
   * that scrolls is the admin content column, not the window, so a `window`
   * listener here would simply never fire.
   */
  useEffect(() => {
    if (!open) return;
    document.addEventListener("scroll", close, { capture: true });
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [open, close]);

  return (
    <>
      {renderTrigger({
        id: triggerId,
        "aria-label": label,
        popoverTarget: menuId,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": menuId,
        style: { anchorName: anchor } as React.CSSProperties,
        onKeyDown: onTriggerKeyDown,
      })}

      <div
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={label}
        // `beforetoggle`, not `toggle`: toggle coalesces, and an open and close
        // within one task reports a single closed->closed event, which would
        // leave aria-expanded lying.
        onBeforeToggle={(event) => {
          const next = (event as unknown as { newState: string }).newState === "open";
          setOpen(next);
          if (!next) return;
          setMounted(true);
          // The panel's contents mount in the same commit, so they are measured
          // and focusable by the time these run.
          const panel = event.currentTarget as HTMLElement;
          requestAnimationFrame(() => {
            placeFallback();
            focusEdge(panel.dataset.openEdge === "last" ? "last" : "first");
            delete panel.dataset.openEdge;
          });
        }}
        onKeyDown={onPanelKeyDown}
        // Two of these open from inside an AccordionItem's `<summary>`, where a
        // click on anything that is not itself a control reaches `<summary>`
        // and toggles the row. The top layer does not help — it is a paint
        // concept, and the event still propagates up the DOM — and
        // `stopPropagation()` does not either, because activation behaviour
        // runs unless the event is *canceled*. Only `preventDefault` cancels.
        //
        // It lives here rather than on the accordion's `actions` wrapper, which
        // is where the quirk belongs, because `AccordionItem` is a server
        // component and cannot take an event handler at all. Harmless for the
        // other menus: the exemption covers every interactive descendant.
        onClick={(event) => {
          if (!(event.target as Element).closest("a,button")) event.preventDefault();
        }}
        // Light dismiss covers pointer and Escape, but not Tab.
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
        }}
        style={{ positionAnchor: anchor, width } as React.CSSProperties}
        className={cn(
          "m-0 min-w-36 rounded-lg border border-gray-200 bg-white p-0 shadow-lg",
          align === "end"
            ? "[position-area:block-end_span-inline-start]"
            : "[position-area:block-end_span-inline-end]",
          "[position-try-fallbacks:flip-block]",
          // Stop a menu hanging in place after its row has scrolled away.
          "[position-visibility:anchors-visible]",
        )}
      >
        {mounted && (
          <ul className="flex flex-col py-1">
            {items.map((item) => {
              const Icon = item.icon;
              const Trailing = item.trailingIcon;
              const body = (
                <>
                  {Icon && <Icon className="size-4 shrink-0 text-gray-400" />}
                  <span className="flex-1 truncate text-left">{item.label}</span>
                  {Trailing && <Trailing className="size-4 shrink-0 text-gray-400" />}
                </>
              );
              const classes = cn(
                "flex w-full items-center gap-3 px-4 py-2.5 text-sm font-medium",
                "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-secondary-500",
                item.destructive ? "text-red-500" : "text-gray-700",
                item.disabled ? "cursor-not-allowed opacity-50" : "hover:bg-gray-50",
              );

              return (
                <li
                  key={item.key}
                  className={
                    item.destructive || item.separatorBefore
                      ? "mt-1 border-t border-gray-200 pt-1"
                      : undefined
                  }
                >
                  {item.href && !item.disabled ? (
                    <Link href={item.href} role="menuitem" tabIndex={-1} className={classes}>
                      {body}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={item.disabled}
                      className={classes}
                      onClick={() => {
                        item.onSelect?.();
                        close();
                      }}
                    >
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
