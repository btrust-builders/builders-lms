import Link from "next/link";
import { ChevronDown } from "@/components/icons";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { TAB_VARIANTS } from "@/components/ui/tabs";
import {
  dayOpenerId,
  daySplit,
  eventLinks,
  eventOpenerId,
  eventsByDate,
  eventTimeLabel,
  monthGrid,
  monthLabel,
} from "@/lib/event-display";
import type { Event } from "@/lib/types/events";
import { EVENT_TYPE_TONES, MAX_CHIPS_PER_DAY } from "@/lib/validation/event-options";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** One shared empty list, rather than a throwaway `[]` per eventless cell. */
const NO_EVENTS: readonly Event[] = [];

/**
 * A month step. `href` is null at a bound — an `<a>` has no disabled state, so
 * the control becomes a `<button disabled>` rather than a focusable dead end.
 */
function MonthStep({
  href,
  label,
  rotate,
}: {
  href: string | null;
  label: string;
  rotate: string;
}) {
  const icon = <ChevronDown className={cn("size-5", rotate)} />;
  return href ? (
    <ButtonLink href={href} variant="secondary" size="icon" aria-label={label}>
      {icon}
    </ButtonLink>
  ) : (
    <Button variant="secondary" size="icon" disabled aria-label={label}>
      {icon}
    </Button>
  );
}

/**
 * "Event Calendar" — Figma 12489:72889.
 *
 * Entirely server-rendered; month navigation is `?month=YYYY-MM` hrefs and the
 * grid ships no client JS. Thirty-five cells carrying up to three chips each
 * is ~100 links — as a client island that is the month's data in the flight
 * payload and again as hydrated props, with chips that would not work before
 * JS. Href-driven is also what `Tabs`, `?cohort=`, `?tab=` and `?page=` all do.
 *
 * A real `<table>`, because the columns ARE the weekdays: `<th scope="col">`
 * gives screen-reader navigation without hand-rolling APG's `role="grid"`
 * roving-tabindex pattern, and the chips being links means ordinary Tab order
 * is already correct.
 *
 * `today` is passed in from the page, computed once on the server. Nothing
 * here reads a clock, so there is no hydration boundary a date can cross.
 *
 * Shared by admin and faculty (13728:164606 draws it identically): `base` is
 * the page its links point at (see `eventLinks`), `action` the header button —
 * admin's Schedule event, faculty's drawn disabled.
 */
export function EventCalendar({
  base,
  action,
  month,
  today,
  events,
  prevMonth,
  nextMonth,
}: {
  base: string;
  action: React.ReactNode;
  month: string;
  today: string;
  events: Event[];
  /** The month "previous" goes to, or null at the data's lower bound. */
  prevMonth: string | null;
  nextMonth: string | null;
}) {
  const { monthHref, eventHref, dayHref } = eventLinks(base);
  const weeks = monthGrid(month);
  const byDate = eventsByDate(events);
  const label = monthLabel(month);
  const segmented = TAB_VARIANTS.segmented;
  const viewBase = "text-sm font-medium";

  return (
    <Card className="flex flex-col">
      <div className="px-6 pt-6">
        <CardHeader
          title="Event Calendar"
          actions={action}
          divider
        />
      </div>

      <div className="flex items-center gap-3 px-6 py-4">
        <MonthStep
          href={prevMonth && monthHref(prevMonth)}
          label="Previous month"
          rotate="rotate-90"
        />
        <MonthStep
          href={nextMonth && monthHref(nextMonth)}
          label="Next month"
          rotate="-rotate-90"
        />
        <ButtonLink href={monthHref(today.slice(0, 7))} variant="secondary" size="sm">
          Today
        </ButtonLink>
        <p className="text-base font-medium text-gray-900">{label}</p>

        {/* Borrows the segmented skin rather than using `Tabs`, which renders a
            Link per item and models no disabled state — giving Week and Day an
            href would make two focusable dead ends. Month is a span: there is
            nothing to press. The same borrow content-editor.tsx makes. */}
        <div role="group" aria-label="Calendar view" className={cn("ml-auto flex", segmented.nav)}>
          <span
            aria-current="true"
            className={cn(viewBase, segmented.link, segmented.current)}
          >
            Month
          </span>
          {["Week", "Day"].map((view) => (
            <button
              key={view}
              type="button"
              disabled
              className={cn(viewBase, segmented.link, segmented.idle, "cursor-not-allowed opacity-50")}
            >
              {view}
            </button>
          ))}
        </div>
      </div>

      {/* Inset inside the card's padding, as the comp draws it — the grid is
          1063 wide there, not full-bleed. That makes each column the card's
          inner width less 48, over seven: 1061/7 here rather than the comp's
          1063/7, because the `Card` border sits outside its box. Same 1px-a-side
          correction recorded in sessions 7 and 8. */}
      <div className="px-6 pb-6">
        <table className="w-full table-fixed border-t border-l border-gray-200">
          <caption className="sr-only">{label}</caption>
          <thead className="bg-gray-50">
            <tr>
              {WEEKDAYS.map((day) => (
                <th
                  key={day}
                  scope="col"
                  className="h-11 border-b border-gray-200 px-3 text-left text-xs font-medium text-gray-600"
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].iso}>
                {week.map((cell) => {
                  // Out-of-month cells draw no events, as the comp specifies —
                  // which does mean a 30 June event is invisible in July.
                  const dayEvents = cell.inMonth
                    ? (byDate.get(cell.iso) ?? NO_EVENTS)
                    : NO_EVENTS;
                  const { shown, hidden } = daySplit(dayEvents, MAX_CHIPS_PER_DAY);
                  const isToday = cell.iso === today;
                  return (
                    <td
                      key={cell.iso}
                      data-day={cell.iso}
                      data-today={isToday || undefined}
                      className={cn(
                        "h-[146px] border-r border-b border-gray-200 p-2 align-top last:border-r-0",
                        cell.inMonth ? "bg-white" : "bg-gray-100",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-[30px] items-center justify-center rounded-full text-xs leading-[18px]",
                          isToday
                            ? "bg-primary-600 font-medium text-white"
                            : cell.inMonth
                              ? "font-semibold text-gray-600"
                              : // Invented: the comp gives out-of-month numbers no
                                // colour, and gray-600 would read as loud as an
                                // in-month day.
                                "text-gray-400 opacity-50",
                        )}
                      >
                        {cell.day}
                      </span>

                      <ul className="mt-1 flex flex-col gap-0.5">
                        {shown.map((event) => (
                          <li key={event.id}>
                            <Link
                              id={eventOpenerId(event.id, "cell")}
                              href={eventHref(event.id, month)}
                              className={cn(
                                "flex h-[18px] items-center gap-1 rounded-sm px-1.5 text-[11px] font-medium",
                                "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-secondary-500",
                                EVENT_TYPE_TONES[event.type],
                              )}
                            >
                              {/* min-w-0 is load-bearing: without it a flex child
                                  will not shrink below its content and the time
                                  is pushed out of the chip. */}
                              <span className="min-w-0 flex-1 truncate">{event.title}</span>
                              <span className="shrink-0 tabular-nums">
                                {eventTimeLabel(event.startTime)}
                              </span>
                            </Link>
                          </li>
                        ))}
                        {hidden > 0 ? (
                          <li>
                            <Link
                              id={dayOpenerId(cell.iso)}
                              href={dayHref(cell.iso, month)}
                              className="block px-1.5 text-xs leading-[18px] text-gray-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-secondary-500"
                            >
                              {hidden} more...
                            </Link>
                          </li>
                        ) : null}
                      </ul>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
