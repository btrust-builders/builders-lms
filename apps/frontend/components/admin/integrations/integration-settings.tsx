import { Edit02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
/**
 * The left-hand column of a connected card — Figma 12489:73197.
 *
 * "Not configured yet": nothing a provider does is configurable, because no
 * provider does anything yet. The comp lists three `label → value` rows per
 * provider ("Auto-create links: On"); listing values nothing acts on would
 * claim behaviour that does not exist. Rows return with real provider
 * behaviour.
 *
 * "View" and the pencil are drawn and disabled: there is no configure surface
 * anywhere in the band, which is also why the card's own "Configure" button is
 * disabled.
 */
export function IntegrationSettings({ name }: { name: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-gray-400">SETTINGS</h4>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" disabled className="px-0 text-secondary-500">
            View
          </Button>
          <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${name} settings`}>
            <Edit02 className="size-4" />
          </Button>
        </div>
      </div>

      {/* The activity column's "No activity yet" treatment: the same kind of state. */}
      <p className="text-sm font-medium text-gray-400">Not configured yet</p>
    </div>
  );
}
