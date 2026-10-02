import { EventRow } from "@/components/admin/events/event-row";
import { AlertTriangle, Calendar } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { Event } from "@/lib/types/events";

/**
 * "Upcoming Events" — Figma 12489:72489, the left half of the row of two.
 *
 * The scroller's height is arithmetic, not a magic number, in the style
 * `dashboard/latest-notices.tsx` already uses:
 *
 *     494 (card) − 48 (p-6) − 45 (header + rule) − 32 (two 16px gaps)
 *                − 40 (footer button)  ≈ 329
 *
 * The cross-check that the sum is right: 329 / 88 = 3.74 rows, which is
 * exactly the clipped fourth row the comp draws.
 *
 * "View all" is drawn and disabled — the band contains no events list screen.
 * The card's hidden count badge (12489:72494) is a discarded variant, not a
 * state, so it is not built.
 *
 * `events: null` is "could not load", kept apart from "none upcoming".
 */
export function UpcomingEventsCard({
  events,
  month,
}: {
  events: Event[] | null;
  month: string;
}) {
  return (
    <Card className="flex h-[494px] flex-col gap-4 p-6">
      <CardHeader title="Upcoming Events" divider />

      {events === null ? (
        <div className="flex-1">
          <EmptyState icon={AlertTriangle} message="Could not load events. Refresh to try again." />
        </div>
      ) : events.length === 0 ? (
        <div className="flex-1">
          <EmptyState icon={Calendar} message="No upcoming events" />
        </div>
      ) : (
        <ul className="h-[329px] overflow-y-auto pr-1">
          {events.map((event) => (
            <EventRow key={event.id} event={event} month={month} />
          ))}
        </ul>
      )}

      <div className="flex justify-end">
        <Button variant="secondary" size="sm" disabled className="min-w-[138px]">
          View all
        </Button>
      </div>
    </Card>
  );
}
