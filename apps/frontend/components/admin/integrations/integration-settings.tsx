import { Edit02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { IntegrationSetting } from "@/lib/types/integrations";

/**
 * The left-hand column of a connected card — Figma 12489:73197.
 *
 * "View" and the pencil are drawn and disabled: there is no configure surface
 * anywhere in the band, which is also why the card's own "Configure" button is
 * disabled.
 */
export function IntegrationSettings({
  settings,
  name,
}: {
  settings: IntegrationSetting[];
  name: string;
}) {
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

      <dl className="flex flex-col gap-2">
        {settings.map((setting) => (
          <div key={setting.label} className="flex items-center justify-between gap-4">
            <dt className="min-w-0 truncate text-sm font-medium text-gray-500">{setting.label}</dt>
            <dd className="shrink-0 text-sm font-medium text-gray-900">{setting.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
