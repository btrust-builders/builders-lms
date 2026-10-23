import { AudienceMeta, FacultyListCard } from "@/components/faculty/notices/faculty-list-card";
import { Calendar, CalendarMini, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import {
  eventDateTile,
  eventLinks,
  eventOpenerId,
  eventTimeRangeLabel,
  eventWeekdayLabel,
} from "@/lib/event-display";
import type { Event } from "@/lib/types/events";

/**
 * One upcoming event — Figma 13728:163828: a month/day tile, the title, the
 * weekday and time, and View, which opens the Event view modal.
 *
 * Deviation: the time is the house 12-hour range with no zone — event times
 * are stored without one (the events migration records the gap), so the
 * comp's "GMT" would be a claim.
 */
function FacultyEventRow({ event, href }: { event: Event; href: string }) {
  const tile = eventDateTile(event.date);
  return (
    <li className="flex items-center gap-4 border-b border-gray-200 pb-4">
      <div className="flex w-[62px] shrink-0 flex-col items-center justify-center self-stretch rounded border border-gray-200 bg-gray-100 p-2">
        <span className="text-xs text-gray-500">{tile.month}</span>
        <span className="text-lg font-semibold text-gray-900">{tile.day}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="text-sm text-gray-600">{event.title}</p>
        <div className="flex min-w-0 items-center gap-4 text-xs text-gray-500">
          <span className="flex shrink-0 items-center gap-1">
            <CalendarMini className="text-gray-400" />
            {eventWeekdayLabel(event.date)} • {eventTimeRangeLabel(event.startTime, event.endTime)}
          </span>
          <AudienceMeta audience={event.audience} />
        </div>
      </div>
      <TextLink
        id={eventOpenerId(event.id, "row")}
        href={href}
        aria-label={`View ${event.title}`}
        className="shrink-0 text-sm"
      >
        View
      </TextLink>
    </li>
  );
}

/**
 * "Upcoming Events & Sessions" — the right card of the faculty Notices &
 * Events tab (13728:163668). Schedule Event is drawn and disabled: faculty
 * have no write path.
 *
 * `base` is the page View links back to (see `eventLinks`); `month` keeps the
 * modal and the calendar agreeing on the month.
 */
export function FacultyUpcomingCard({
  events,
  base,
  month,
}: {
  events: Event[] | null;
  base: string;
  month: string;
}) {
  const { eventHref } = eventLinks(base);
  return (
    <FacultyListCard
      title="Upcoming Events & Sessions"
      searchId="faculty-event-search"
      searchLabel="Search events"
      actions={
        <Button size="sm" disabled>
          <Plus className="size-5" />
          Schedule Event
        </Button>
      }
      items={events}
      errorMessage="Could not load events. Refresh to try again."
      empty={{ icon: Calendar, message: "No upcoming events" }}
      listClassName="max-h-[564px]"
      renderItem={(event) => (
        <FacultyEventRow key={event.id} event={event} href={eventHref(event.id, month)} />
      )}
    />
  );
}
