"use client";

import { useActionState, useId, useRef, useState } from "react";
import { disconnectIntegrationAction } from "@/app/actions/integrations";
import { ModalShell } from "@/components/admin/modal-shell";
import { X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { ActionState } from "@/lib/types/action-state";
import type { Integration } from "@/lib/types/integrations";
import { restoreFocus } from "@/lib/focus";
import { FormError } from "@/components/ui/form-actions";
import {
  integrationCardId,
  integrationTriggerId,
} from "@/lib/validation/integration-options";

/**
 * Disconnect an integration — INVENTED, behind a confirmation.
 *
 * The comp gives a connected card a "Configure" button and a chevron and no
 * way to undo the connection at all. `group-discord-slot.tsx` already made
 * exactly this argument in the other direction — it disabled unlink because
 * "unlink in particular would be a one-way door without the edit dialog to
 * undo it". Connect is wired here and persisted, so the door has to swing
 * both ways; otherwise a mistaken connect would be permanent.
 *
 * The confirm invents no visual language: the same 458px `ModalShell` the
 * other dialogs use, with the submit in `danger` so a near-black "Disconnect"
 * is not sitting beside a white "Cancel". The Delete Group precedent.
 */
export function DisconnectButton({ integration }: { integration: Integration }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const triggerId = integrationTriggerId(integration.slug, "disconnect");

  // See `connect-dialog.tsx`: a cancel keeps its trigger, a disconnect swaps
  // it for the Connect button, so the two exits restore to different things —
  // and the restore itself has to wait for the dialog's own `close` event.
  const replacedRef = useRef(false);
  function dismiss(replaced: boolean) {
    replacedRef.current = replaced;
    setOpen(false);
  }

  // `useActionState`, not a bare `useTransition` that throws the result away:
  // "That integration is not connected" was closing the dialog reporting
  // success, and `dismiss(true)` then sent focus to the card while the
  // Disconnect button was still sitting there. `ConnectForm` gets this right.
  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await disconnectIntegrationAction(prev, formData);
      if (result === null) dismiss(true);
      return result;
    },
    null,
  );

  return (
    <>
      <Button
        id={triggerId}
        variant="ghost"
        size="icon-sm"
        aria-label={`Disconnect ${integration.name}`}
        onClick={() => setOpen(true)}
      >
        <X className="size-4" />
      </Button>

      {/* Mounted always, `open` passed down — see the note in
          `connect-dialog.tsx`: unmounting the <Dialog> removes the native
          element instead of close()ing it, and focus falls to <body>. */}
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          restoreFocus(
            replacedRef.current && integrationCardId(integration.slug),
            integrationTriggerId(integration.slug, "disconnect"),
          );
        }}
        labelledBy={titleId}
      >
        <form action={formAction}>
          <input type="hidden" name="slug" value={integration.slug} />
          <ModalShell
            titleId={titleId}
            icon={X}
            title={`Disconnect ${integration.name}?`}
            description={`${integration.name} will be marked as not connected. The activity log keeps the record, and you can connect it again at any time.`}
            submitLabel="Disconnect"
            submitVariant="danger"
            pending={pending}
            onCancel={() => dismiss(false)}
          >
            <FormError error={state?.error} />
          </ModalShell>
      </form>
      </Dialog>
    </>
  );
}
