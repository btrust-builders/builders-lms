import { z } from "zod";
import { INVITE_ROLES, NOTICE_TYPES } from "@/lib/validation/admin-options";
import { audienceSchema } from "@/lib/validation/audience";

export { AUDIENCE_LABELS, INVITE_ROLES, NOTICE_TYPES } from "@/lib/validation/admin-options";

/** Post a notice — Figma 12489:72080. */
export const postNoticeSchema = z.object({
  title: z.string().trim().min(1, "Enter a title"),
  type: z.enum(NOTICE_TYPES, { message: "Choose a notice type" }),
  message: z.string().trim().min(1, "Write a message"),
  /**
   * Wired, as of the Notices & Events section. It used to be accepted and
   * discarded, on the belief that the audience control needed a list of
   * cohorts, pathways and roles that did not exist — see the dialog's
   * docblock. The frame behind it (12489:92444) is six fixed role labels and
   * needs no data source at all.
   *
   * Repeated fields, one per checked box, read with `getAll`.
   */
  audience: audienceSchema,
});

/** Invite users — Figma 12489:92062. */
export const inviteUsersSchema = z.object({
  emails: z
    .array(z.email("Enter valid email addresses"))
    .min(1, "Enter at least one email address"),
  role: z.enum(INVITE_ROLES, { message: "Choose a role" }),
  message: z.string().trim().optional(),
});
