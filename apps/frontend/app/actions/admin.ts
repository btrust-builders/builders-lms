"use server";

import { revalidatePath } from "next/cache";
import { serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import { addNotice } from "@/lib/mock/notices";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";
import { inviteUsersSchema, postNoticeSchema } from "@/lib/validation/admin";
import { formText, invalid } from "@/lib/validation/form-errors";
import type { InviteUsersResponse } from "@builders-lms/api-types";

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
    audience: formData.getAll("audience").map(String).filter(Boolean),
  });
  if (!parsed.success) return invalid(parsed.error);

  const { title, type, message, audience } = parsed.data;
  addNotice({ kind: type, title, body: message, audience });

  revalidatePath("/admin");
  revalidatePath("/admin/notices");
  return null;
}

/**
 * What an invite can come back with. Its own shape rather than the shared
 * `ActionState`, because "two invited, one already had an account" is not a
 * failure and must not be dressed as one: `skipped` and `notice` say what
 * happened, so the dialog can keep only the skipped addresses and explain
 * them, instead of leaving the already-invited chips in place for a second
 * Send to report as "already has an account".
 *
 * `null` still means "all done, close".
 */
export type InviteUsersState =
  | (NonNullable<ActionState> & { notice?: undefined; skipped?: undefined })
  | { error?: undefined; fieldErrors?: undefined; notice: string; skipped: string[] }
  | null;

/**
 * Invite users — Figma 12489:92062. `POST /users/invites`.
 *
 * The addresses arrive as repeated `emails` fields, one per chip, so this reads
 * them with `getAll` rather than `formText`. The admin's message, once
 * validated and dropped, now reaches the email. See `handlers::users::
 * invite_users` for why an invite is a reset code.
 */
export async function inviteUsers(
  _prev: InviteUsersState,
  formData: FormData,
): Promise<InviteUsersState> {
  await requireAdmin();

  const parsed = inviteUsersSchema.safeParse({
    emails: formData.getAll("emails").map(String).filter(Boolean),
    role: formText(formData, "role"),
    message: formText(formData, "message"),
  });
  if (!parsed.success) return invalid(parsed.error);

  let result: InviteUsersResponse;
  try {
    result = await serverFetch<InviteUsersResponse>("/users/invites", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify(parsed.data),
    });
  } catch {
    return { error: "Could not send the invites. Try again." };
  }

  // Revalidated even when some were skipped: the ones that were invited are
  // real rows now, and the table under the dialog should show them.
  if (result.invited.length > 0) {
    revalidatePath("/admin/users");
    revalidatePath("/admin");
  }

  if (result.skipped.length === 0) return null;

  const invited = result.invited.length;
  const notice =
    (invited > 0 ? `Invited ${invited}. ` : "") +
    `${result.skipped.length === 1 ? "This address already has" : "These addresses already have"} an account, so ${result.skipped.length === 1 ? "it was" : "they were"} not invited.`;
  return { notice, skipped: result.skipped };
}
