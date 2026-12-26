import { z } from "zod";
import { audienceSchema } from "@/lib/validation/audience";
import {
  EVENT_TYPES,
  MAX_EVENT_CAPACITY,
  MAX_EVENT_DESCRIPTION_CHARS,
  MAX_EVENT_LOCATION_CHARS,
  MAX_EVENT_TITLE_CHARS,
  MIN_EVENT_CAPACITY,
} from "@/lib/validation/event-options";

export { EVENT_TYPES } from "@/lib/validation/event-options";

/** 24-hour `HH:mm` that is a real time — `99:99` used to pass the shape check. */
export const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Schedule Event — Figma 12489:74335.
 *
 * The zod half of the split with ./event-options. A CLIENT component must
 * import from ./event-options directly, because reaching this module pulls the
 * whole of zod into its bundle.
 */
export const scheduleEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Give the event a title")
      .max(MAX_EVENT_TITLE_CHARS, "That title is too long"),
    type: z.enum(EVENT_TYPES, { message: "Choose an event type" }),
    date: z.iso.date("Choose a date"),
    startTime: z.string().regex(HH_MM, "Choose a start time"),
    endTime: z.string().regex(HH_MM, "Choose an end time"),
    location: z.string().trim().max(MAX_EVENT_LOCATION_CHARS, "That location is too long"),
    /**
     * Blank is a real answer — "no cap" — so an empty box becomes null rather
     * than being floored to a minimum. That is also why this is a plain input
     * and not `CapacityInput`, whose stepper cannot represent empty.
     */
    capacity: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : Number(v)))
      .refine((v) => v === null || Number.isInteger(v), "Capacity must be a whole number")
      .refine(
        (v) => v === null || (v >= MIN_EVENT_CAPACITY && v <= MAX_EVENT_CAPACITY),
        `Capacity must be between ${MIN_EVENT_CAPACITY} and ${MAX_EVENT_CAPACITY}`,
      ),
    audience: audienceSchema,
    description: z
      .string()
      .trim()
      .max(MAX_EVENT_DESCRIPTION_CHARS, "That description is too long"),
  })
  // Both are "HH:mm", so the string compare is the time compare.
  .refine((v) => v.endTime > v.startTime, {
    message: "The end time must be after the start time",
    path: ["endTime"],
  });

export type ScheduleEventInput = z.infer<typeof scheduleEventSchema>;
