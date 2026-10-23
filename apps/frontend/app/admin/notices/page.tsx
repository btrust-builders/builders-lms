import { AdminShell } from "@/components/admin/admin-shell";
import { DayEventsModal } from "@/components/admin/events/day-events-modal";
import { EventCalendar } from "@/components/admin/events/event-calendar";
import { EventViewModal } from "@/components/admin/events/event-view-modal";
import { ScheduleEventButton } from "@/components/admin/events/schedule-event-dialog";
import { UpcomingEventsCard } from "@/components/admin/events/upcoming-events-card";
import { NoticesCard } from "@/components/admin/notices/notices-card";
import { AlertTriangle } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getEvent, getEventCalendar } from "@/lib/api/events";
import { listNotices } from "@/lib/api/notices";
import { isoToday } from "@/lib/date";
import { ADMIN_EVENTS_BASE } from "@/lib/event-display";
import { asMonth, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Notices & Events" };

/**
 * Notices & Events — Figma "Admin Dashboard > Notces & Events" (12489:72472),
 * the band's only page, from `GET /events/calendar`, `GET /notices` and, for
 * the view modal, `GET /events/{id}`.
 *
 * Everything here is server-rendered. The three dialogs are the only client
 * islands, and each mounts only when its own query param is present — so a
 * pasted `?event=` URL arrives with the modal already open in the initial HTML,
 * and back closes it.
 *
 * `?month=` is shape-checked here and CLAMPED by the server: the months the
 * calendar may show run a month past the events either side, so only the
 * side holding the events knows the bounds. The page renders the month the
 * server settled on, and the arrows go where the server says.
 *
 * `today` comes from the same response — the database's, the one that
 * decided "upcoming" — and is threaded down to the today pill. No component
 * below reads a clock, which is what keeps the calendar free of a hydration
 * boundary that a date could cross.
 */
export default async function AdminNoticesPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const eventId = one(query, "event");
  const day = one(query, "day");

  // Concurrent, each with its own `.catch` — load-bearing for the concurrency,
  // for the reasons /admin/pathways spells out. The page guards itself;
  // app/admin/layout.tsx is a backstop, not a gate.
  //
  // `?event=` is deliberately NOT scoped to the displayed month: the Upcoming
  // Events card lists events from other months and its View must still work.
  // An unknown or malformed id simply opens nothing.
  const [, calendar, noticeList, event] = await Promise.all([
    requireAdmin(),
    getEventCalendar(asMonth(one(query, "month"))).catch(() => null),
    listNotices().catch(() => null),
    eventId ? getEvent(eventId).catch(() => null) : null,
  ]);

  // Only the could-not-load case falls back to this server's clock, and then
  // only for the modals' close links: no calendar renders.
  const month = calendar?.month ?? isoToday().slice(0, 7);
  // The day modal lists that day's events from the month on screen —
  // `dayHref` always carries its month, so a day outside it is a stale link.
  const dayEvents = day && calendar ? calendar.events.filter((e) => e.date === day) : [];

  return (
    <AdminShell
      pathname="/admin/notices"
      title="Notices & Events"
      description="Broadcast updates to learner and faculty dashboards"
    >
      <div className="grid grid-cols-2 items-start gap-4">
        <UpcomingEventsCard events={calendar?.upcoming ?? null} month={month} />
        <NoticesCard notices={noticeList?.notices ?? null} />
      </div>

      {calendar ? (
        <EventCalendar
          base={ADMIN_EVENTS_BASE}
          action={<ScheduleEventButton />}
          month={month}
          today={calendar.today}
          events={calendar.events}
          prevMonth={calendar.prevMonth}
          nextMonth={calendar.nextMonth}
        />
      ) : (
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} message="Could not load events. Refresh to try again." />
        </Card>
      )}

      {event ? (
        <EventViewModal key={event.id} event={event} base={ADMIN_EVENTS_BASE} month={month} />
      ) : null}
      {day && dayEvents.length > 0 ? (
        <DayEventsModal base={ADMIN_EVENTS_BASE} date={day} events={dayEvents} month={month} />
      ) : null}
    </AdminShell>
  );
}
