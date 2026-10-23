"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EventTypeBadge } from "@/components/admin/events/event-type-badge";
import { ModalPanel } from "@/components/admin/modal-panel";
import { Calendar } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import {
  dayOpenerId,
  eventFullDateLabel,
  eventLinks,
  eventTimeRangeLabel,
} from "@/lib/event-display";
import type { Event } from "@/lib/types/events";

/**
 * Every event on one day — where a cell's "N more..." goes.
 *
 * INVENTED, like the Event view modal it leads to. The overflow line is drawn
 * with no destination, and the sticky note makes the view modal reachable from
 * it. The alternatives were worse: inert is a dead affordance, and a
 * `DropdownMenu` popover would strip the chips of their colour and time,
 * announce a list of events as a menu, and put a client island in up to 35
 * cells.
 */
export function DayEventsModal({
  base,
  date,
  events,
  month,
}: {
  /** The page the links point at — a string, as `EventViewModal`'s is. */
  base: string;
  date: string;
  events: Event[];
  month: string;
}) {
  const { monthHref, eventHref } = eventLinks(base);
  const closeHref = monthHref(month);
  const router = useRouter();
  const titleId = useId();
  const [open, setOpen] = useState(true);

  function close() {
    setOpen(false);
    router.replace(closeHref, { scroll: false });
    // Same restore the Event view modal needs, and for the same reason: this
    // mounts as the result of a navigation, so `<dialog>`'s own restore lands
    // on `<body>`. Its opener is the cell's "N more..." link.
    requestAnimationFrame(() => document.getElementById(dayOpenerId(date))?.focus());
  }

  return (
    <Dialog open={open} onClose={close} labelledBy={titleId}>
      <ModalPanel
        titleId={titleId}
        icon={Calendar}
        title={eventFullDateLabel(date)}
        description={`${events.length} ${events.length === 1 ? "event" : "events"}`}
        footer={
          <Button variant="secondary" size="md" onClick={close}>
            Close
          </Button>
        }
      >
        <ul className="flex flex-col gap-2">
          {events.map((event) => (
            <li key={event.id}>
              {/* `replace`, so the day modal is swapped for the detail rather
                  than stacked — back should leave the calendar, not this. */}
              <Link
                href={eventHref(event.id, month)}
                replace
                className="flex flex-col gap-1 rounded-lg border border-gray-200 p-3 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
              >
                <span className="flex items-center gap-2">
                  <EventTypeBadge type={event.type} className="max-w-none" />
                  <span className="text-xs text-gray-500">
                    {eventTimeRangeLabel(event.startTime, event.endTime)}
                  </span>
                </span>
                <span className="text-sm font-medium text-gray-900">{event.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      </ModalPanel>
    </Dialog>
  );
}
