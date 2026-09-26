import type { AudienceLabel } from "@/lib/validation/admin-options";
import type { EventType } from "@/lib/validation/event-options";

/**
 * Shapes for the Notices & Events screens, written as the API responses they
 * will become. Kept out of lib/mock/events.ts so the fixture module is
 * deletable in one commit, matching lib/types/groups.ts.
 *
 * There is no `EventRow`. `GroupRow extends Group` exists because a group has
 * real joins to make; an event joins to nothing.
 */
export interface Event {
  id: string;
  title: string;
  type: EventType;
  /**
   * ISO `yyyy-mm-dd`. A DATE, not a datetime and not a `Date` — the same three
   * reasons `Cohort.startDate` gives: it is what `<input type="date">` reads
   * and writes; ISO compares lexicographically, so bucketing 35 calendar cells
   * is string equality with no timezone in it; and it crosses the RSC boundary
   * as a plain string.
   */
  date: string;
  /**
   * 24-hour `"HH:mm"`, which is what `<input type="time">` reads and writes.
   * The display form ("9:00AM") is DERIVED in lib/event-display.ts, never
   * stored — storing it is precisely the mistake `Notice.age` made.
   */
  startTime: string;
  endTime: string;
  /** "Location or call link" — one field in the comp, so one field here. */
  location: string;
  /** null when the box was left blank. */
  capacity: number | null;
  audience: AudienceLabel[];
  description: string;
  /**
   * The event row prints "Host: …" but the Schedule Event modal collects no
   * host, so the action defaults this to the admin who scheduled it. Raised
   * with the designer.
   */
  host: string;
  createdAt: string;
}

export type NewEvent = Omit<Event, "id" | "createdAt">;
