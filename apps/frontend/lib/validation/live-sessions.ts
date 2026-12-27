import { z } from "zod";
import {
  AGENDA_MINUTES,
  ATTENDANCE_STATUSES,
  BREAKOUT_NAME_MAX_LENGTH,
  MAX_MARKS,
  MAX_SESSION_ITEMS,
  RESOURCE_URL_MAX_LENGTH,
  SESSION_CAPACITY,
  SESSION_DESCRIPTION_MAX_LENGTH,
  SESSION_ITEM_MAX_LENGTH,
  SESSION_LOCATION_MAX_LENGTH,
  SESSION_TIMEZONE_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
} from "@/lib/validation/live-session-options";
import { HH_MM } from "@/lib/validation/events";
import { isWebUrl } from "@/lib/submission-display";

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

const trimmed = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, message);

/**
 * Schedule Live Session's payload — the wizard's draft, shaped by
 * `payloadOf` in the Review step. The same rules as `validate_schedule` in
 * `models/live_session.rs`; what needs the database (the cohort being the
 * caller's, the date within it, a start still to come, the zone, every learner,
 * facilitator and homegroup being the cohort's) is the API's. Paths name the
 * field, so `stepOfPath` can send "Go back and fix it" to its step.
 */
export const scheduleSessionSchema = z
  .object({
    submissionKey: z.uuid("Start the wizard again from Schedule session."),
    cohort: z.string().min(1, "Choose a cohort."),
    title: trimmed(SESSION_TITLE_MAX_LENGTH, `Give the session a title of up to ${SESSION_TITLE_MAX_LENGTH} characters.`),
    date: z.iso.date("Choose a date."),
    startTime: z.string().regex(HH_MM, "Choose a start time."),
    endTime: z.string().regex(HH_MM, "Choose an end time."),
    timezone: trimmed(SESSION_TIMEZONE_MAX_LENGTH, "Choose a time zone."),
    location: z.string().trim().max(SESSION_LOCATION_MAX_LENGTH, `Keep the location under ${SESSION_LOCATION_MAX_LENGTH} characters.`),
    capacity: z.number().int().min(SESSION_CAPACITY.min).max(SESSION_CAPACITY.max).nullable(),
    description: z.string().trim().max(SESSION_DESCRIPTION_MAX_LENGTH, `Keep the description under ${SESSION_DESCRIPTION_MAX_LENGTH} characters.`),
    agenda: z
      .array(
        z.object({
          title: trimmed(SESSION_ITEM_MAX_LENGTH, "Give every agenda item a title."),
          minutes: z.number().int().min(AGENDA_MINUTES.min).max(AGENDA_MINUTES.max, "Agenda items run 1 to 480 minutes."),
        }),
      )
      .max(MAX_SESSION_ITEMS, `Add at most ${MAX_SESSION_ITEMS} agenda items.`),
    checklist: z
      .array(trimmed(SESSION_ITEM_MAX_LENGTH, "Give every checklist item a label."))
      .max(MAX_SESSION_ITEMS, `Add at most ${MAX_SESSION_ITEMS} checklist items.`),
    openToAll: z.boolean(),
    participants: z
      .array(z.uuid())
      .max(MAX_MARKS)
      .refine((ids) => new Set(ids).size === ids.length, "Choose each participant once."),
    breakouts: z
      .array(
        z.object({
          name: trimmed(BREAKOUT_NAME_MAX_LENGTH, "Give every group a name."),
          homegroupId: z.uuid().nullable(),
          facilitatorId: z.uuid().nullable(),
          members: z.array(z.uuid()),
        }),
      )
      .max(MAX_SESSION_ITEMS, `Make at most ${MAX_SESSION_ITEMS} breakout groups.`),
    resources: z
      .array(
        z.object({
          title: trimmed(SESSION_ITEM_MAX_LENGTH, "Every link needs a title."),
          url: z
            .string()
            .trim()
            .max(RESOURCE_URL_MAX_LENGTH)
            .refine(isWebUrl, "Links must start with http:// or https://."),
        }),
      )
      .max(MAX_SESSION_ITEMS, `Add at most ${MAX_SESSION_ITEMS} links.`),
  })
  .refine((s) => s.endTime > s.startTime, {
    path: ["endTime"],
    message: "The session must end after it starts.",
  })
  .refine((s) => s.openToAll || s.participants.length > 0, {
    path: ["participants"],
    message: "Choose at least one participant.",
  })
  .refine((s) => new Set(s.breakouts.map((b) => b.name.toLowerCase())).size === s.breakouts.length, {
    path: ["breakouts"],
    message: "Give every breakout group a different name.",
  })
  .refine(
    (s) => {
      const members = s.breakouts.flatMap((b) => b.members);
      const chosen = new Set(s.participants);
      return (
        new Set(members).size === members.length &&
        (s.openToAll || members.every((m) => chosen.has(m)))
      );
    },
    { path: ["breakouts"], message: "Put each learner in one group, from this session's learners." },
  );
