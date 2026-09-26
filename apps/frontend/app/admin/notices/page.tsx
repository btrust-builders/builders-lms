import { AdminShell } from "@/components/admin/admin-shell";
import { DayEventsModal } from "@/components/admin/events/day-events-modal";
import { EventCalendar } from "@/components/admin/events/event-calendar";
import { EventViewModal } from "@/components/admin/events/event-view-modal";
import { UpcomingEventsCard } from "@/components/admin/events/upcoming-events-card";
import { NoticesCard } from "@/components/admin/notices/notices-card";
import { isoToday, shiftMonth } from "@/lib/date";
import { monthHref } from "@/lib/event-display";
import {
  eventMonthRange,
  eventsInMonth,
  eventsOnDay,
  getEvent,
  upcomingEvents,
} from "@/lib/mock/events";
import { latestNotices } from "@/lib/mock/notices";
import { asMonth, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Notices & Events" };

/**
 * Notices & Events — Figma "Admin Dashboard > Notces & Events" (12489:72472),
 * the band's only page.
 *
 * Everything here is server-rendered. The three dialogs are the only client
 * islands, and each mounts only when its own query param is present — so a
 * pasted `?event=` URL arrives with the modal already open in the initial HTML,
 * and back closes it.
 *
 * `today` is computed once here and threaded down. No component below reads a
 * clock, which is what keeps the calendar free of a hydration boundary that a
 * date could cross.
 */
export default async function AdminNoticesPage({ searchParams }: { searchParams: SearchParams }) {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();

  const query = await searchParams;
  const today = isoToday();
  const range = eventMonthRange();
  const month = asMonth(one(query, "month"), range, today.slice(0, 7));

  // `?event=` is deliberately NOT scoped to the displayed month: the Upcoming
  // Events card lists events from other months and its View must still work.
  // Lesson 43's second question, answered permissively on purpose.
  const event = getEvent(one(query, "event") ?? "");
  const day = one(query, "day");
  const dayEvents = day ? eventsOnDay(day) : [];

  // The month each arrow goes to, or null at a bound. Computed once here
  // rather than deriving a boolean the calendar would have to re-derive the
  // month from — one shift per direction, not two.
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);

  return (
    <AdminShell
      pathname="/admin/notices"
      title="Notices & Events"
      description="Broadcast updates to learner and faculty dashboards"
    >
      <div className="grid grid-cols-2 items-start gap-4">
        <UpcomingEventsCard events={upcomingEvents()} month={month} />
        <NoticesCard notices={latestNotices} />
      </div>

      <EventCalendar
        month={month}
        today={today}
        events={eventsInMonth(month)}
        prevMonth={prev >= range.min ? prev : null}
        nextMonth={next <= range.max ? next : null}
      />

      {event ? (
        <EventViewModal key={event.id} event={event} closeHref={monthHref(month)} />
      ) : null}
      {day && dayEvents.length > 0 ? (
        <DayEventsModal
          date={day}
          events={dayEvents}
          month={month}
          closeHref={monthHref(month)}
        />
      ) : null}
    </AdminShell>
  );
}
