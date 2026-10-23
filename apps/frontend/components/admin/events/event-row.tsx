import Link from "next/link";
import { AudienceChips } from "@/components/admin/audience-chips";
import { EventTypeBadge, Pill } from "@/components/admin/events/event-type-badge";
import { Edit02, Trash01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  ADMIN_EVENTS_BASE,
  eventLinks,
  eventMetaLine,
  eventOpenerId,
  eventPlatform,
} from "@/lib/event-display";
import type { Event } from "@/lib/types/events";
import { PLATFORM_TONES } from "@/lib/validation/event-options";

// Admin-only, so its links are always the admin page's.
const { eventHref } = eventLinks(ADMIN_EVENTS_BASE);

/**
 * One row of the Upcoming Events card — Figma 12489:72497.
 *
 * `min-h`, not a fixed 88px: a long title has to wrap, and the clipping the
 * comp draws comes from the card's scroller, not from the row.
 *
 * Edit and delete are drawn and disabled — no edit modal and no confirmation
 * dialog exist anywhere in the band. "View" is the exception: it opens the
 * Event view modal.
 */
export function EventRow({ event, month }: { event: Event; month: string }) {
  const platform = eventPlatform(event.location);
  return (
    <li className="flex min-h-[88px] flex-col gap-2 border-b border-gray-200 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Link
            id={eventOpenerId(event.id, "row")}
            href={eventHref(event.id, month)}
            className="text-sm font-medium text-gray-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
          >
            {event.title}
          </Link>
          <p className="truncate text-xs font-medium text-gray-400">{eventMetaLine(event)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3.5">
          <Link
            href={eventHref(event.id, month)}
            className="text-sm font-medium text-secondary-500 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
          >
            View
          </Link>
          <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${event.title}`}>
            <Edit02 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled
            aria-label={`Delete ${event.title}`}
            className="text-red-500"
          >
            <Trash01 className="size-4" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <EventTypeBadge type={event.type} />
        <AudienceChips audience={event.audience} />
        {platform.label ? (
          <Pill tone={PLATFORM_TONES[platform.platform]} className="max-w-[160px]">
            {platform.label}
          </Pill>
        ) : null}
      </div>
    </li>
  );
}
