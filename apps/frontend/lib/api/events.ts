import "server-only";
import { cache } from "react";
import { nullOn404, scopedPath, serverFetch, type ReadScope } from "@/lib/api-client";
import { narrowed, narrowedList } from "@/lib/api/narrowed";
import { getAuthCookie } from "@/lib/auth";
import type { Event } from "@/lib/types/events";
import { AUDIENCE_LABELS } from "@/lib/validation/admin-options";
import { EVENT_TYPES } from "@/lib/validation/event-options";
import type { EventCalendarResponse, EventResponse } from "@builders-lms/api-types";

/**
 * Events, from the backend.
 *
 * The date and the two times arrive as plain calendar values ("2026-07-17",
 * "09:00:00") with no time zone — see the events migration for the gap that
 * leaves. The times are cut to `HH:mm` here, the shape `Event` documents.
 */

function toEvent(dto: EventResponse): Event {
  return {
    id: dto.id,
    title: dto.title,
    type: narrowed("event", dto.id, "type", dto.type, EVENT_TYPES, "Other"),
    date: dto.date,
    startTime: dto.startTime.slice(0, 5),
    endTime: dto.endTime.slice(0, 5),
    location: dto.location,
    capacity: dto.capacity,
    audience: narrowedList("event", dto.id, "audience", dto.audience, AUDIENCE_LABELS),
    description: dto.description,
    host: dto.host,
  };
}

/**
 * `month` is the one the SERVER settled on — the requested month, clamped;
 * `prevMonth` / `nextMonth` are the arrows, `null` at a bound; `today` is the
 * database's, the same one that decided `upcoming`.
 */
export type EventCalendar = Omit<EventCalendarResponse, "events" | "upcoming"> & {
  events: Event[];
  upcoming: Event[];
};

/**
 * The calendar's month and the Upcoming card, in one request.
 *
 * `month` is passed through only when well-formed — the server clamps it into
 * range and says which month it settled on, because the range comes from the
 * data and the page cannot know it before asking. Omitted, it is today's.
 * `scope` picks the admin or the faculty route; the response is the same.
 */
export const getEventCalendar = cache(async function getEventCalendar(
  month: string | undefined,
  scope: ReadScope = "admin",
): Promise<EventCalendar> {
  const query = month ? `?month=${encodeURIComponent(month)}` : "";
  const dto = await serverFetch<EventCalendarResponse>(
    scopedPath(scope, `/events/calendar${query}`),
    { token: await getAuthCookie() },
  );
  return { ...dto, events: dto.events.map(toEvent), upcoming: dto.upcoming.map(toEvent) };
});

/** One event for the view modal, or `null` when there is no such event. */
export const getEvent = cache(async function getEvent(
  id: string,
  scope: ReadScope = "admin",
): Promise<Event | null> {
  const dto = await nullOn404(
    serverFetch<EventResponse>(scopedPath(scope, `/events/${encodeURIComponent(id)}`), {
      token: await getAuthCookie(),
    }),
  );
  return dto && toEvent(dto);
});
