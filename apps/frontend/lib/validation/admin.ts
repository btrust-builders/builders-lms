import { z } from "zod";
import { INVITE_ROLES, NOTICE_TYPES } from "@/lib/validation/admin-options";

export { INVITE_ROLES, NOTICE_TYPES } from "@/lib/validation/admin-options";

/** Post a notice — Figma 12489:72080. */
export const postNoticeSchema = z.object({
  title: z.string().trim().min(1, "Enter a title"),
  type: z.enum(NOTICE_TYPES, { message: "Choose a notice type" }),
  message: z.string().trim().min(1, "Write a message"),
  // Audience is not wired to anything yet — see the dialog's JSDoc — so it is
  // accepted and ignored rather than made required.
  audience: z.string().trim().optional(),
});

/** Invite users — Figma 12489:92062. */
export const inviteUsersSchema = z.object({
  emails: z
    .array(z.email("Enter valid email addresses"))
    .min(1, "Enter at least one email address"),
  role: z.enum(INVITE_ROLES, { message: "Choose a role" }),
  message: z.string().trim().optional(),
});
