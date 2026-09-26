/**
 * Restore focus after a `<dialog>` closes.
 *
 * MUST be called from the dialog's own `close` handler, never from the click
 * that starts the close. `components/ui/dialog.tsx` calls `el.close()` inside a
 * `useEffect`, which runs AFTER paint, while a `requestAnimationFrame`
 * scheduled by the click runs BEFORE it — so the click's focus lands first and
 * is then overwritten by the browser's own restore. The `close` event is
 * dispatched after that restore, which is the first moment a focus call wins.
 * Lesson 54, which cost four measurements to pin down.
 *
 * The ids are tried in order and the first that resolves takes focus, which is
 * what a caller needs when a mutation has just replaced the element the dialog
 * was opened from. Pass `false` for a candidate that does not apply this time
 * rather than branching at the call site.
 *
 * Id BUILDERS stay with their feature's vocabulary (`eventOpenerId` in
 * `lib/event-display.ts`, `integrationTriggerId` in
 * `lib/validation/integration-options.ts`); only the timing lives here.
 *
 * `components/admin/events/event-view-modal.tsx` and `day-events-modal.tsx`
 * still hand-roll this from the click, so both carry the ordering bug above.
 * Converting them is the follow-up — they also unmount their `<Dialog>` rather
 * than closing it, which is a second half of the same problem.
 */
export function restoreFocus(...ids: (string | false | null | undefined)[]) {
  requestAnimationFrame(() => {
    for (const id of ids) {
      const el = id ? document.getElementById(id) : null;
      if (el) {
        el.focus();
        return;
      }
    }
  });
}
