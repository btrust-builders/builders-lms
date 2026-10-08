"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ANCHOR_SUPPORTED } from "@/lib/anchor";
import { cn } from "@/lib/utils";

export interface TooltipProps {
  /** The text shown. Must already be the trigger's accessible name — see below. */
  label: string;
  /**
   * Only show while this media query matches — the sidebar rail passes the
   * condition under which its labels are hidden. Omit to always show.
   */
  media?: string;
  children: React.ReactNode;
}

/** How long a tooltip lingers after the pointer leaves, so it can be reached. */
const HIDE_DELAY_MS = 100;

/**
 * Browsers without the Popover API (pre-2024) get no tooltip rather than an
 * error: `:popover-open` is an invalid selector there and `matches` throws.
 * The panel itself is hidden there by CSS — see its classes.
 */
const POPOVER_SUPPORTED =
  typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;

/** Whether keyboard focus is on the trigger — the tooltip stays while it is. */
const holdsFocus = (wrap: HTMLElement | null) => wrap?.querySelector(":focus-visible") != null;

/** Beside the trigger, centred on it — for browsers without anchor positioning. */
function placeBeside(trigger: HTMLElement, tip: HTMLElement) {
  const t = trigger.getBoundingClientRect();
  const p = tip.getBoundingClientRect();
  tip.style.position = "fixed";
  tip.style.margin = "0";
  tip.style.inset = "auto";
  tip.style.left = `${t.right + 8}px`;
  tip.style.top = `${t.top + (t.height - p.height) / 2}px`;
}

/**
 * A text tooltip that appears on hover and on keyboard focus.
 *
 * Built like `components/ui/dropdown-menu.tsx`: a `popover="manual"` panel, so
 * it renders in the top layer and no `overflow` ancestor can clip it — the
 * admin sidebar is a scroll container, which clips anything absolutely
 * positioned inside it — placed by CSS anchor positioning, or measured by hand
 * where that is unsupported. `manual` rather than `auto`, so opening one never
 * closes an open menu.
 *
 * The panel is `aria-hidden`: this shows a name the trigger ALREADY has (the
 * rail's visually hidden label), so wiring it up as a description would make a
 * screen reader say the name twice. Do not use it for text the trigger lacks.
 *
 * WCAG 1.4.13: dismissible (Escape, from anywhere), hoverable (a short grace
 * period lets the pointer move onto the panel) and persistent (it stays until
 * the pointer AND focus have both left). It shows on `:focus-visible` only, so
 * a mouse click does not pop one, and never on touch — the rail shows captions
 * there.
 */
export function Tooltip({ label, media, children }: TooltipProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const tipId = `tip-${uid}`;
  const anchor = `--tip-${uid}`;
  const [open, setOpen] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);

  const hide = useCallback(() => {
    window.clearTimeout(hideTimer.current);
    const tip = document.getElementById(tipId);
    if (POPOVER_SUPPORTED && tip?.matches(":popover-open")) tip.hidePopover();
  }, [tipId]);

  function hideSoon() {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (!holdsFocus(wrapRef.current)) hide();
    }, HIDE_DELAY_MS);
  }

  function show(trigger: HTMLElement) {
    window.clearTimeout(hideTimer.current);
    if (!POPOVER_SUPPORTED || (media && !window.matchMedia(media).matches)) return;
    const tip = document.getElementById(tipId);
    if (!tip || tip.matches(":popover-open")) return;
    tip.showPopover();
    if (!ANCHOR_SUPPORTED) placeBeside(trigger, tip);
  }

  /**
   * While open: Escape dismisses it wherever focus is (a hovered tooltip has
   * no focus to catch the key), and resizing closes it.
   *
   * Scrolling closes a HOVER tooltip, but not a focus one: Tab itself scrolls
   * the rail to bring the next item into view, and closing there would mean a
   * keyboard user never sees the tooltip for anything below the fold. A focus
   * tooltip follows its trigger instead — by itself under anchor positioning
   * (`position-visibility` hides it if the trigger scrolls out of view), by
   * hand otherwise. Capture phase, since the rail and the content column
   * scroll, not the window.
   */
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    const onScroll = () => {
      const wrap = wrapRef.current;
      const tip = document.getElementById(tipId);
      if (!wrap || !tip || !holdsFocus(wrap)) return hide();
      if (!ANCHOR_SUPPORTED) placeBeside(wrap, tip);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("scroll", onScroll, { capture: true });
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", hide);
    };
  }, [open, hide, tipId]);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  return (
    <>
      <div
        ref={wrapRef}
        style={{ anchorName: anchor } as React.CSSProperties}
        onPointerEnter={(event) => {
          if (event.pointerType !== "touch") show(event.currentTarget);
        }}
        onPointerLeave={hideSoon}
        onFocus={(event) => {
          if ((event.target as Element).matches(":focus-visible")) show(event.currentTarget);
        }}
        // Focus leaving is not the end while the pointer still holds it open:
        // closing here would drop a hovered tooltip that no pointer-enter can
        // bring back until the pointer leaves and returns.
        onBlur={() => {
          const tip = document.getElementById(tipId);
          if (!wrapRef.current?.matches(":hover") && !tip?.matches(":hover")) hide();
        }}
      >
        {children}
      </div>
      <div
        id={tipId}
        popover="manual"
        aria-hidden="true"
        onBeforeToggle={(event) =>
          setOpen((event as unknown as { newState: string }).newState === "open")
        }
        onPointerEnter={() => window.clearTimeout(hideTimer.current)}
        onPointerLeave={hideSoon}
        style={{ positionAnchor: anchor } as React.CSSProperties}
        className={cn(
          // Hidden unless open, by a rule a browser without the Popover API
          // cannot parse: there `popover` is an unknown attribute, the UA
          // never hides the panel, and `:popover-open` invalidates the rule
          // that would show it — so it stays hidden, with no mount-time state
          // to keep server and client markup apart.
          "hidden [&:popover-open]:block",
          "m-0 ml-2 rounded-md border-0 bg-gray-900 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-white shadow-lg",
          "[position-area:inline-end]",
          // Gone, not floating over nothing, once its trigger scrolls away.
          "[position-visibility:anchors-visible]",
        )}
      >
        {label}
      </div>
    </>
  );
}
