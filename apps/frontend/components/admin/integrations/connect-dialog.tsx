"use client";

import { useActionState, useId, useRef, useState } from "react";
import { connectIntegrationAction } from "@/app/actions/integrations";
import { ProviderLogo } from "@/components/admin/integrations/provider-logo";
import { ModalShell } from "@/components/admin/modal-shell";
import { Link04, Tool02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Toggle } from "@/components/ui/toggle";
import type { Integration } from "@/lib/types/integrations";
import { restoreFocus } from "@/lib/focus";
import type { ActionState } from "@/lib/types/action-state";
import { FormError } from "@/components/ui/form-actions";
import {
  integrationCardId,
  integrationTriggerId,
  MAX_API_KEY_CHARS,
  OAUTH_SCOPES,
} from "@/lib/validation/integration-options";

/**
 * Connect an integration — Figma 12489:73117, in two variants.
 *
 * Trigger-only export, so the card stays a server component — the
 * `PostNoticeButton` / `ScheduleEventButton` pattern. Local state rather than a
 * query param: this is reachable from exactly one place and there is nothing
 * to share or restore.
 *
 * ## Why two variants
 *
 * The comp draws ONE modal — an "API Key / Webhook" field on the Homerun card.
 * For Discord, GitHub, Google Calendar, Google Meet and Zoom that is the wrong
 * affordance outright: they connect by an OAuth redirect and there is no key to
 * paste. Five modals are missing from the file, or the one that exists was
 * meant to be generic. Raised with the designer; until then each provider says
 * which flow it wants and this renders the matching one.
 *
 * The OAuth confirm is INVENTED. It names the scopes a real integration would
 * need, which is deliberately more than the app currently holds — the backend
 * asks Discord for `identify email` and keeps no token at all.
 *
 * ## What submitting does
 *
 * Flips a boolean in process memory. See `lib/mock/integrations.ts`. Nothing
 * leaves this process, and the button says "Authorize & connect" because that
 * is what the comp draws, not because anything is authorized.
 *
 * Every field is CONTROLLED: React 19 resets an uncontrolled `<form action>`'s
 * fields once the action settles, including on a validation failure, which
 * would hand the admin an empty key box under the error telling them to fill
 * it in.
 */
export function ConnectButton({ integration }: { integration: Integration }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  // `replaced` distinguishes the two exits: a cancel returns to the Connect
  // button, a successful connect returns to the card, because the button it
  // came from is about to be swapped for Configure/Disconnect. The intent is
  // recorded here and acted on in the dialog's own `close` handler — see
  // `restoreIntegrationFocus` for why it cannot happen any earlier.
  const replacedRef = useRef(false);
  const dismiss = (replaced: boolean) => {
    replacedRef.current = replaced;
    setOpen(false);
  };


  return (
    <>
      <Button
        id={integrationTriggerId(integration.slug, "connect")}
        size="md"
        className="gap-2"
        onClick={() => setOpen(true)}
      >
        <Link04 className="size-5" />
        Connect
      </Button>
      {/* Always mounted, `open` passed down: unmounting the <Dialog> removes
          the native element instead of close()ing it, and a removed dialog
          never runs its own focus restore — focus lands on <body>. `Dialog`
          only renders its children while open, so the form below still
          remounts clean on every opening. */}
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false);
          // First id that resolves wins: after a successful connect the trigger
          // is about to be swapped for Configure/Disconnect, so the card is the
          // only stable target.
          restoreFocus(
            replacedRef.current && integrationCardId(integration.slug),
            integrationTriggerId(integration.slug, "connect"),
          );
        }}
        labelledBy={titleId}
      >
        <ConnectForm
          integration={integration}
          titleId={titleId}
          onCancel={() => dismiss(false)}
          onConnected={() => dismiss(true)}
        />
      </Dialog>
    </>
  );
}

function ConnectForm({
  integration,
  titleId,
  onCancel,
  onConnected,
}: {
  integration: Integration;
  titleId: string;
  onCancel: () => void;
  onConnected: () => void;
}) {
  const isApiKey = integration.connectMethod === "api-key";
  const [apiKey, setApiKey] = useState("");
  const [autoMigrate, setAutoMigrate] = useState(true);
  const [notifyOnError, setNotifyOnError] = useState(true);

  const [state, formAction, pending] = useActionState(
    async (prev: ActionState, formData: FormData) => {
      const result = await connectIntegrationAction(prev, formData);
      // A null result is success; anything else is a field error to render.
      if (result === null) onConnected();
      return result;
    },
    null,
  );

  const scopes = OAUTH_SCOPES[integration.slug];

  return (
    <form action={formAction}>
      <input type="hidden" name="slug" value={integration.slug} />
      <ModalShell
        titleId={titleId}
        // The comp's featured-icon layer is named `check-circle` and renders
        // `tool-02`, a spanner. Built from what renders (lesson 20).
        icon={Tool02}
        title={`${integration.name} Integration`}
        description={
          isApiKey
            ? // The comp's copy here reads "This randomly creates groups, name
              // them and fills learners based on the selected cohort" — which
              // is ungrammatical and describes the Groups band's job, not data
              // import. Replaced; raised.
              `Paste the API key or webhook URL from your ${integration.name} workspace to import learners and keep them in sync.`
            : `You'll be redirected to ${integration.name} to authorize Btrust Builders.`
        }
        submitLabel={isApiKey ? "Authorize & connect" : `Continue to ${integration.name}`}
        pending={pending}
        onCancel={onCancel}
      >
        {isApiKey ? (
          <>
            <Input
              label="API Key / Webhook"
              name="apiKey"
              value={apiKey}
              onChange={(event) => setApiKey(event.target.value)}
              maxLength={MAX_API_KEY_CHARS}
              placeholder="Paste your key or webhook URL"
              error={state?.fieldErrors?.apiKey?.[0]}
              autoComplete="off"
            />
            <Toggle
              name="autoMigrate"
              label="Auto-migrate approved candidates"
              bordered={false}
              checked={autoMigrate}
              onChange={setAutoMigrate}
            />
            <Toggle
              name="notifyOnError"
              label="Notify admin on import errors"
              bordered={false}
              checked={notifyOnError}
              onChange={setNotifyOnError}
            />
          </>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <ProviderLogo logoUrl={integration.logoUrl} />
              <p className="text-sm text-gray-600">{integration.description}</p>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-gray-700">
                Btrust Builders will be able to:
              </p>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {scopes.map((scope) => (
                  <li key={scope} className="text-sm text-gray-600">
                    {scope}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <FormError error={state?.fieldErrors?.apiKey ? undefined : state?.error} />
    </ModalShell>
    </form>
  );
}
