"use client";

import { useEffect, useRef } from "react";

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Labels the dialog for assistive tech — the id of its heading. */
  labelledBy: string;
  children: React.ReactNode;
}

/**
 * Modal dialog, on the native `<dialog>` element.
 *
 * `showModal()` is what gives us the focus trap, Escape-to-close, top-layer
 * stacking above every z-index on the page, and `::backdrop`. Hand-rolling a
 * focus trap on a portal is the part that usually ships subtly broken, so the
 * platform does it here and this component only fills the three gaps it leaves:
 * closing on a backdrop click, locking the page behind, and keeping React's
 * `open` prop in step with the element's own state.
 *
 * `::backdrop` is reachable from Tailwind's `backdrop:` variant, so the whole
 * thing stays in utilities with no stylesheet rule of its own.
 */
export function Dialog({ open, onClose, labelledBy, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Guard both ways: calling showModal() on an already-open dialog throws.
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // `<dialog>` makes the rest of the page inert but does not stop it scrolling.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      // Fires for Escape and for any close() — the single place state resyncs.
      onClose={onClose}
      // A click that lands on the dialog itself rather than on the panel inside
      // it is a click on the backdrop: the element fills the viewport, and the
      // panel stops the event by being the deeper target.
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      // The UA stylesheet caps a dialog's width and height; the panel needs to
      // be able to use the viewport it is centred in.
      className="m-auto max-h-dvh max-w-dvw bg-transparent p-4 backdrop:bg-gray-900/60"
    >
      {/* Only mount the contents while open, so each opening starts clean —
          no stale form state, and no focus landing in a hidden subtree. */}
      {open ? children : null}
    </dialog>
  );
}
