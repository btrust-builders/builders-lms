import { DayEventsModal } from "@/components/admin/events/day-events-modal";
import { EventCalendar } from "@/components/admin/events/event-calendar";
import { EventViewModal } from "@/components/admin/events/event-view-modal";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { FacultyNoticesCard } from "@/components/faculty/notices/faculty-notices-card";
import { FacultyUpcomingCard } from "@/components/faculty/notices/faculty-upcoming-card";
import { AlertTriangle, CalendarPlus02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FigureCard } from "@/components/ui/stat-card";
import { Tabs } from "@/components/ui/tabs";
import { getEvent, getEventCalendar } from "@/lib/api/events";
import { listNotices } from "@/lib/api/notices";
import { isoToday } from "@/lib/date";
import { asMonth, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { asFacultyNoticeTab } from "@/lib/validation/event-options";

export const metadata = { title: "Notices & Events" };

const BASE = "/dashboard/notices";
/** The calendar tab's links carry the tab, so month steps stay on it. */
const CALENDAR_BASE = `${BASE}?tab=calendar`;

/**
 * Faculty Notices & Events — Figma 13728:162880 (Notices & Events) and
 * 13728:164606 (Calendar), from `GET /faculty/notices`,
 * `GET /faculty/events/calendar` and, for the view modal,
 * `GET /faculty/events/{id}` — the admin readers with `scope: "faculty"`:
 * every notice and event, as admin reads them.
 *
 * Read-only. Post Notice, Schedule Event, Edit and Archive are drawn and
 * disabled — faculty have no write path. Archive (13728:164130) is drawn as an
 * inert tab: notices have no archived or expired state to list.
 *
 * Both tabs need the calendar response (its `upcoming` feeds the Notices tab,
 * `upcomingTotal` the Scheduled Events tile) and the notice list (the tiles), so both are
 * read whichever tab is open; the `cache`d notice read is shared with the
 * sidebar badge. `?month=`, `?event=` and `?day=` behave as on the admin page,
 * which documents them.
 */
export default async function FacultyNoticesPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const tab = asFacultyNoticeTab(one(query, "tab"));
  const eventId = one(query, "event");
  const day = one(query, "day");

  const [, calendar, noticeList, event] = await Promise.all([
    requireFaculty(),
    getEventCalendar(asMonth(one(query, "month")), "faculty").catch(() => null),
    listNotices("faculty").catch(() => null),
    eventId ? getEvent(eventId, "faculty").catch(() => null) : null,
  ]);

  const month = calendar?.month ?? isoToday().slice(0, 7);
  // Where the modals close back to: the tab they were opened over.
  const base = tab === "calendar" ? CALENDAR_BASE : BASE;
  const dayEvents = day && calendar ? calendar.events.filter((e) => e.date === day) : [];

  return (
    <FacultyShell
      pathname="/dashboard/notices"
      title="Notices & Events"
      description="Keep your cohort informed and on schedule"
    >
      <div className="grid grid-cols-3 gap-4">
        <FigureCard label="Published Notices" value={noticeList ? String(noticeList.total) : "—"} />
        <FigureCard
          label="Scheduled Events"
          value={calendar ? String(calendar.upcomingTotal) : "—"}
        />
        {/* "This week" is the badge's window — Deadline notices posted in the
            last 7 days; a notice carries no due date of its own. */}
        <FigureCard
          label="Deadlined This Week"
          value={noticeList ? String(noticeList.deadlines) : "—"}
          valueTone="danger"
        />
      </div>

      <Tabs
        aria-label="Notices and events sections"
        active={tab}
        items={[
          { key: "notices", label: "Notices & Events", href: BASE },
          { key: "calendar", label: "Calendar", href: CALENDAR_BASE },
          { key: "archive", label: "Archive" },
        ]}
      />

      {tab === "notices" ? (
        <div className="grid grid-cols-[641fr_454fr] items-start gap-4">
          <FacultyNoticesCard notices={noticeList?.notices ?? null} />
          <FacultyUpcomingCard events={calendar?.upcoming ?? null} base={BASE} month={month} />
        </div>
      ) : calendar ? (
        <EventCalendar
          base={CALENDAR_BASE}
          action={
            <Button variant="secondary" size="sm" disabled>
              <CalendarPlus02 className="size-5" />
              Schedule event
            </Button>
          }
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

      {event ? <EventViewModal key={event.id} event={event} base={base} month={month} /> : null}
      {day && dayEvents.length > 0 ? (
        <DayEventsModal base={base} date={day} events={dayEvents} month={month} />
      ) : null}
    </FacultyShell>
  );
}
