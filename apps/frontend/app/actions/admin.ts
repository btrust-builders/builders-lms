"use server";

import { revalidatePath } from "next/cache";
import { addInvitedUsers, addNotice } from "@/lib/mock/admin";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { inviteUsersSchema, postNoticeSchema } from "@/lib/validation/admin";
import { formText, invalid } from "@/lib/validation/form-errors";

/**
 * Post a notice — Figma 12489:72080.
 *
 * Writes to the fixtures in lib/mock/admin.ts; there is no notices table and no
 * endpoint. When there is, the `addNotice` call becomes a `serverFetch` POST
 * and the rest of this function is already the right shape.
 *
 * `requireAdmin()` is called here as well as on the page: a server action is
 * its own entry point, reachable by POST without ever rendering the page that
 * hosts the form, so the page's guard does not cover it.
 */
export async function postNotice(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();

  const parsed = postNoticeSchema.safeParse({
    title: formText(formData, "title"),
    type: formText(formData, "type"),
    message: formText(formData, "message"),
    audience: formText(formData, "audience"),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { title, type, message } = parsed.data;
  addNotice({ kind: type, title, body: message });

  revalidatePath("/admin");
  return null;
}

/**
 * Invite users — Figma 12489:92062.
 *
 * The addresses arrive as repeated `emails` fields, one per chip, so this reads
 * them with `getAll` rather than `formText`.
 */
export async function inviteUsers(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdmin();

  const parsed = inviteUsersSchema.safeParse({
    emails: formData.getAll("emails").map(String).filter(Boolean),
    role: formText(formData, "role"),
    message: formText(formData, "message"),
  });
  if (!parsed.success) return invalid(parsed.error);

  addInvitedUsers(parsed.data.emails, parsed.data.role);

  revalidatePath("/admin/users");
  return null;
}
