import { z } from "zod";
import {
  ENGAGEMENT_CHOICES,
  MAX_DURATION_WEEKS,
  MIN_DURATION_WEEKS,
  PATHWAY_LEVELS,
  PUBLISH_TIMINGS,
} from "@/lib/validation/pathway-options";

export {
  ENGAGEMENT_CHOICES,
  MODES_FOR_CHOICE,
  PATHWAY_LEVELS,
  PUBLISH_TIMINGS,
} from "@/lib/validation/pathway-options";

/**
 * Create Pathway — Figma 12489:81764 and siblings.
 *
 * The zod half of the split with ./pathway-options, same shape as
 * ./admin and ./admin-options. The re-exports above are for server callers'
 * convenience; a CLIENT component must import from ./pathway-options directly,
 * because reaching this module pulls the whole of zod into its bundle.
 *
 * This validates a payload the client assembled from sessionStorage, so it is
 * not a formality: the draft is user-editable storage, and the wizard's own
 * step guards are hand-written predicates that deliberately know nothing about
 * this schema.
 */

const CHOICES = ENGAGEMENT_CHOICES.map((c) => c.value) as [string, ...string[]];
const TIMINGS = PUBLISH_TIMINGS.map((t) => t.value) as [string, ...string[]];

const trimmed = (max: number, message: string) => z.string().trim().min(1, message).max(max);

const weekSchema = z.object({
  title: trimmed(100, "Every week needs a title"),
  description: z.string().trim().max(100).default(""),
  scheduled: z.boolean().default(false),
  publishBy: z.enum(TIMINGS).default("date"),
  timezone: z.string().trim().max(64).default(""),
  timezoneLabel: z.string().trim().max(120).default(""),
  date: z.string().trim().max(10).default(""),
  time: z.string().trim().max(5).default(""),
  daysAfterEnrolment: z.string().trim().max(3).default(""),
  items: z
    .array(
      z.object({
        title: trimmed(120, "Every lecture item needs a title"),
        description: z.string().trim().max(200).default(""),
      }),
    )
    .max(50)
    .default([]),
});

export const createPathwaySchema = z.object({
  title: trimmed(80, "Give the pathway a title"),
  description: z.string().trim().max(100).default(""),
  level: z.enum(PATHWAY_LEVELS, { message: "Choose a level" }),
  // Arrives as a string from `<input type="number">`; coerced rather than
  // parsed by hand so the message is zod's.
  durationWeeks: z.coerce
    .number()
    .int("Duration must be a whole number of weeks")
    .min(MIN_DURATION_WEEKS, `Duration must be at least ${MIN_DURATION_WEEKS} week`)
    .max(MAX_DURATION_WEEKS, `Duration cannot exceed ${MAX_DURATION_WEEKS} weeks`),
  engagement: z.enum(CHOICES, { message: "Choose an engagement mode" }),
  objectives: z
    .array(z.string().trim().max(200))
    .transform((list) => list.filter(Boolean))
    .pipe(z.array(z.string()).min(1, "Add at least one learning objective").max(20)),
  weeks: z.array(weekSchema).min(1, "Add at least one week").max(MAX_DURATION_WEEKS),
});

export type CreatePathwayValues = z.infer<typeof createPathwaySchema>;
