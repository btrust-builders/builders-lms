"use client";

import { useActionState, useId, useState } from "react";
import { inviteUsers, type InviteUsersState } from "@/app/actions/admin";
import { ModalShell } from "@/components/admin/modal-shell";
import { UserPlus02 } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { TokenInput } from "@/components/ui/token-input";
import { INVITE_ROLES, INVITE_ROLE_OPTIONS } from "@/lib/validation/admin-options";
import { FormError } from "@/components/ui/form-actions";

/**
 * "Invite Users" — Figma "Modal - Invite users - Mutiple users" (12489:92062).
 *
 * Like PostNoticeButton, this exports the trigger so the User Directory header
 * stays a server component.
 */
export function InviteUsersButton(props: Omit<ButtonProps, "children" | "onClick">) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const [emails, setEmails] = useState<string[]>([]);
  const [role, setRole] = useState<string>(INVITE_ROLES[0]);

  // The Dialog unmounts its children on close, so the uncontrolled inputs clear
  // themselves. These two are controlled and live out here, so closing has to
  // clear them explicitly — otherwise the next open still shows the last role.
  function close() {
    setEmails([]);
    setRole(INVITE_ROLES[0]);
    setOpen(false);
  }

  const [state, formAction, pending] = useActionState<InviteUsersState, FormData>(
    async (prev, formData) => {
      const next = await inviteUsers(prev, formData);
      if (!next) close();
      // A partial success: the invited chips go, the skipped ones stay with
      // the notice explaining them, so a second Send cannot re-report the
      // people who were just invited as "already has an account".
      else if (next.skipped) setEmails(next.skipped);
      return next;
    },
    null,
  );

  return (
    <>
      <Button onClick={() => setOpen(true)} {...props}>
        <UserPlus02 />
        Invite users
      </Button>

      <Dialog open={open} onClose={close} labelledBy={titleId}>
        <form action={formAction} noValidate>
          <ModalShell
            titleId={titleId}
            icon={UserPlus02}
            title="Invite Users"
            description="Send an enrollment invite to potential learners or send an admin invite to admin, faculty, mentors, and moderators."
            submitLabel="Send invite"
            pending={pending}
            onCancel={close}
          >
            {state?.notice && (
              <p role="status" className="text-sm text-gray-600">
                {state.notice}
              </p>
            )}
            {/* The form-level failure — a network or server error with no
                field to blame. Field errors render under their fields. */}
            {state?.error && !state.fieldErrors && <FormError error={state.error} />}
            <TokenInput
              name="emails"
              label="Email address"
              placeholder="name@example.com"
              hint="Paste multiple emails for bulk invite"
              tokens={emails}
              onChange={setEmails}
              error={state?.fieldErrors?.emails?.[0]}
            />
            <ChipGroup
              name="role"
              label="Role"
              options={INVITE_ROLE_OPTIONS}
              value={role}
              onChange={setRole}
              error={state?.fieldErrors?.role?.[0]}
            />
            <Textarea
              name="message"
              label="Custom message"
              rows={5}
              placeholder="Write your announcement..."
              hint="Optional — included in the invitation email"
              error={state?.fieldErrors?.message?.[0]}
            />
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
