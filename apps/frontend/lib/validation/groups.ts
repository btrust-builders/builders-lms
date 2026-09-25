import { z } from "zod";
import {
  MAX_DISCORD_CHANNEL_CHARS,
  MAX_GROUP_CAPACITY,
  MAX_GROUP_NAME_CHARS,
  MIN_GROUP_CAPACITY,
} from "@/lib/validation/group-options";

export {
  DEFAULT_GROUP_CAPACITY,
  MAX_GROUP_CAPACITY,
  MIN_GROUP_CAPACITY,
} from "@/lib/validation/group-options";

/**
 * Create Group — Figma 12489:74443 / 74577.
 *
 * The zod half of the split with ./group-options, same shape as ./cohorts and
 * ./cohort-options. The re-exports above are for server callers' convenience;
 * a CLIENT component must import from ./group-options directly, because
 * reaching this module pulls the whole of zod into its bundle.
 */

/**
 * Stored without the leading "#": the card renders one, the placeholder shows
 * one, so there is a single canonical stored form and a single render site.
 * Deliberately loose on charset — a strict rule would reject the comp's own
 * placeholder, which carries an uppercase letter.
 */
const discordChannel = z
  .string()
  .trim()
  .transform((v) => v.replace(/^#+/, "").trim())
  .refine((v) => !/\s/.test(v), "A channel name cannot contain spaces")
  .refine((v) => v.length <= MAX_DISCORD_CHANNEL_CHARS, "That channel name is too long")
  .transform((v) => (v === "" ? null : v));

export const createGroupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Give the group a title")
      .max(MAX_GROUP_NAME_CHARS, `Keep the title under ${MAX_GROUP_NAME_CHARS} characters`),
    /**
     * Not a `z.enum`. Create Cohort mints cohorts at runtime, so an enum over a
     * frozen list would reject one created ten seconds earlier. Existence is
     * checked in the action against the live fixture.
     */
    cohortId: z.string().trim().min(1, "Choose a cohort"),
    discordChannel: discordChannel.default(""),
    capacity: z.coerce
      .number()
      .int("Capacity must be a whole number")
      .min(MIN_GROUP_CAPACITY, `Capacity must be at least ${MIN_GROUP_CAPACITY}`)
      .max(MAX_GROUP_CAPACITY, `Capacity cannot exceed ${MAX_GROUP_CAPACITY}`),
    /**
     * No vocabulary `.refine`, the mirror image of `facultyIds`: faculty are a
     * closed const the schema can check, learners are an open runtime list. The
     * action checks them against the chosen cohort's roster.
     *
     * No `manualAssign` field either — the toggle only controls whether this
     * subtree is mounted, so an unticked one submits nothing.
     */
    learnerIds: z.array(z.string()).default([]),
  })
  .refine((v) => v.learnerIds.length <= v.capacity, {
    message: "You have picked more learners than the group has seats",
    path: ["learnerIds"],
  });

export type CreateGroupInput = z.infer<typeof createGroupSchema>;

/**
 * Auto-generate, specific cohort — Figma 12489:74656.
 *
 * Both optional fields are optional in the comp's own labels. Capacity always
 * submits a number because `CapacityInput` floors an empty box to its minimum
 * by design, so "optional" means "defaulted" rather than "may be blank".
 */
export const autoGenerateSchema = z.object({
  cohortId: z.string().trim().min(1, "Choose a cohort"),
  discordChannel: discordChannel.default(""),
  capacity: z.coerce
    .number()
    .int("Capacity must be a whole number")
    .min(MIN_GROUP_CAPACITY, `Capacity must be at least ${MIN_GROUP_CAPACITY}`)
    .max(MAX_GROUP_CAPACITY, `Capacity cannot exceed ${MAX_GROUP_CAPACITY}`),
});
