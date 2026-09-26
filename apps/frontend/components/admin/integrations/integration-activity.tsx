import { Button } from "@/components/ui/button";
import type { ActivityEntry } from "@/lib/types/integrations";
import { cn } from "@/lib/utils";

/**
 * The right-hand column of a connected card — Figma 12489:73197.
 *
 * DEVIATION: the comp heads all six of these `IMPORT LOGS`. Only Homerun
 * imports anything; for Discord, Google Calendar, Google Meet and Zoom the
 * rows are sync events, so the drawn heading is wrong on five of six panels.
 * "ACTIVITY" is the one label that is true on all six.
 *
 * "View" is drawn and disabled — there is no log screen anywhere in the band.
 */
export function IntegrationActivity({ entries }: { entries: ActivityEntry[] }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-2 border-l border-gray-200 pl-6">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold text-gray-400">ACTIVITY</h4>
        <Button variant="ghost" size="sm" disabled className="px-0 text-secondary-500">
          View
        </Button>
      </div>

      {entries.length === 0 ? (
        // Drawn with no dot, unlike every populated row.
        <p className="text-sm font-medium text-gray-400">No activity yet</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  entry.level === "warning" ? "bg-yellow-600" : "bg-green-600",
                )}
              />
              <span className="min-w-0 truncate text-sm font-medium text-gray-500">
                {entry.message}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
