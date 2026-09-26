import { ConnectButton } from "@/components/admin/integrations/connect-dialog";
import { DisconnectButton } from "@/components/admin/integrations/disconnect-button";
import { IntegrationActivity } from "@/components/admin/integrations/integration-activity";
import { IntegrationSettings } from "@/components/admin/integrations/integration-settings";
import { ProviderLogo } from "@/components/admin/integrations/provider-logo";
import { ChevronDown, Settings04 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Integration } from "@/lib/types/integrations";
import { integrationCardId } from "@/lib/validation/integration-options";

/**
 * One provider row — Figma 12489:72992 (disconnected) and 12489:73197
 * (connected).
 *
 * Two things the comp draws that are NOT reproduced:
 *
 *  - A footer line under every disconnected card reading "Not connected -
 *    click Connect to authorize integration". That is the status badge sitting
 *    six inches to its left, said a second time, on all six cards. Dropped.
 *  - The logo's 40px disc is filled `rgba(240,253,244,0)` — Green/50 at zero
 *    alpha. An invisible fill is the absence of a background, not a background.
 *
 * Connected cards are drawn ALWAYS EXPANDED, which is the only state the comp
 * contains — and yet each carries a `chevron-down`, which normally reads
 * "collapsed". No collapsed card exists anywhere in the file, so the chevron
 * is rendered as drawn and disabled rather than inventing a disclosure the
 * design never specified. Raised with the designer.
 *
 * `Configure` is disabled for the usual reason: no configure surface exists.
 * Disconnect, which the comp omits entirely, is the one control added here —
 * see `disconnect-button.tsx`.
 */
export function IntegrationCard({ integration }: { integration: Integration }) {
  return (
    <li
      id={integrationCardId(integration.slug)}
      // -1, not 0: focus lands here programmatically after a connect or
      // disconnect replaces the button that opened the dialog. It is not a tab
      // stop of its own.
      tabIndex={-1}
      className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
    >
      <div className="flex items-center gap-4">
        <ProviderLogo logoUrl={integration.logoUrl} />

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-base font-medium text-gray-900">{integration.name}</h3>
            <Badge tone={integration.connected ? "green" : "gray"}>
              {integration.connected ? "Connected" : "Not connected"}
            </Badge>
          </div>
          <p className="truncate text-xs text-gray-400">{integration.description}</p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {integration.connected ? (
            <>
              <Button variant="secondary" size="md" disabled className="gap-2">
                <Settings04 className="size-5" />
                Configure
              </Button>
              <DisconnectButton integration={integration} />
              <Button
                variant="ghost"
                size="icon-sm"
                disabled
                aria-label={`Collapse ${integration.name}`}
              >
                <ChevronDown className="size-5" />
              </Button>
            </>
          ) : (
            <ConnectButton integration={integration} />
          )}
        </div>
      </div>

      {integration.connected ? (
        <>
          <hr className="border-gray-200" />
          {/* The comp exports both this rule and the vertical one between the
              columns as SVG <img> elements; they are borders here. */}
          <div className="flex gap-6">
            <IntegrationSettings settings={integration.settings} name={integration.name} />
            <IntegrationActivity entries={integration.activity} />
          </div>
        </>
      ) : null}
    </li>
  );
}
