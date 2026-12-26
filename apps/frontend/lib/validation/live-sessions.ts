import { z } from "zod";
import { ATTENDANCE_STATUSES, MAX_MARKS } from "@/lib/validation/live-session-options";

/**
 * The register's marks — Live Session Details (Figma 13728:166643). Only the
 * server action imports this; the register reads its vocabulary from the
 * zod-free `live-session-options.ts` (lesson 40).
 *
 * One status for every learner sent: a row's menu marks one learner, Mark all
 * present marks every learner not yet marked — `unmarkedOnly`, so the API
 * leaves alone any mark made since the page loaded. `validate_marks` in
 * `models/live_session.rs` holds the same rules (1 to `MAX_MARKS`, each learner
 * once); the learners' cohort is the API's to check.
 */
export const markAttendanceSchema = z.object({
  status: z.enum(ATTENDANCE_STATUSES, "Choose present or absent."),
  enrolments: z
    .array(z.uuid())
    .min(1, "Choose a learner to mark.")
    .max(MAX_MARKS, `Mark at most ${MAX_MARKS} learners at once.`)
    .refine((ids) => new Set(ids).size === ids.length, "Mark each learner once."),
  unmarkedOnly: z.boolean(),
});
