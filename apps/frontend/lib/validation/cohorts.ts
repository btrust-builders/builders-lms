import { z } from "zod";
import {
  MAX_CAPACITY,
  MAX_COHORT_TITLE_CHARS,
  MAX_FACULTY_PER_COHORT,
  MIN_CAPACITY,
} from "@/lib/validation/cohort-options";

/**
 * Create Cohort — Figma 12489:74924 / 75054.
 *
 * The zod half of the split with ./cohort-options, same shape as
 * ./pathways and ./pathway-options. A CLIENT component must import from
 * ./cohort-options, because reaching this module pulls the whole of zod into
 * its bundle.
 */

export const createCohortSchema = z
  .object({
    /**
     * Not a `z.enum` over PATHWAY_OPTIONS: pathways are a table and grow at
     * runtime. Existence is the backend's check — a missing pathway is the
     * cohort insert's foreign-key violation, answered 404.
     */
    pathwaySlug: z.string().trim().min(1, "Choose a pathway"),
    title: z
      .string()
      .trim()
      .min(1, "Give the cohort a title")
      .max(MAX_COHORT_TITLE_CHARS, `Keep the title under ${MAX_COHORT_TITLE_CHARS} characters`),
    startDate: z.iso.date("Choose a start date"),
    endDate: z.iso.date("Choose an end date"),
    capacity: z.coerce
      .number()
      .int("Capacity must be a whole number")
      .min(MIN_CAPACITY, `Capacity must be at least ${MIN_CAPACITY}`)
      .max(MAX_CAPACITY, `Capacity cannot exceed ${MAX_CAPACITY}`),
    /**
     * No `addFaculty` field: the toggle controls visibility only, and when it
     * is off the subtree is unmounted so nothing is submitted. One fewer field
     * that can disagree with the list beside it.
     */
    // Instructor `users` ids. That each IS an instructor is the backend's
    // check, against the real list — the old hardcoded list of five is gone.
    facultyIds: z
      .array(z.uuid("Choose faculty from the list"))
      .max(MAX_FACULTY_PER_COHORT, `Pick at most ${MAX_FACULTY_PER_COHORT} faculty`)
      .default([]),
  })
  // Both are ISO, so the string compare is the date compare. `path` puts the
  // message on the End Date input rather than only in the summary.
  .refine((v) => v.endDate >= v.startDate, {
    message: "End date must be on or after the start date",
    path: ["endDate"],
  });

export type CreateCohortInput = z.infer<typeof createCohortSchema>;
