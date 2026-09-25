"use client";

import { useActionState, useId, useState } from "react";
import { postNotice } from "@/app/actions/admin";
import { ModalShell } from "@/components/admin/modal-shell";
import { Announcement02, SearchLg } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NOTICE_TYPES, NOTICE_TYPE_OPTIONS } from "@/lib/validation/admin-options";
import type { ActionState } from "@/lib/types/action-state";

/**
 * "Post a notice" — Figma "Modal - Post notice - Base form" (12489:72080).
 *
 * Exports the trigger rather than the dialog so the server components that host
 * it — the topbar and the Latest Notices card — stay server components.
 *
 * The Audience field renders as the design draws it but is inert: selecting an
 * audience needs the list of cohorts, pathways and roles from the separate
 * "Audience search dropdown" frame (12489:92444), and none of that data
 * exists. The action accepts and ignores the value.
 */
export function PostNoticeButton(props: Omit<ButtonProps, "children" | "onClick">) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const [type, setType] = useState<string>(NOTICE_TYPES[0]);

  // The Dialog unmounts its children on close, so the uncontrolled inputs clear
  // themselves. `type` is controlled and lives out here, so closing has to
  // clear it explicitly — otherwise the next open still shows the last choice.
  function close() {
    setType(NOTICE_TYPES[0]);
    setOpen(false);
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await postNotice(prev, formData);
      // `null` means it went through — same close-on-success handshake the
      // resend form uses in components/auth/verify-code-form.tsx.
      if (!next) close();
      return next;
    },
    null,
  );

  return (
    <>
      <Button onClick={() => setOpen(true)} {...props}>
        <Announcement02 />
        Post Notice
      </Button>

      <Dialog open={open} onClose={close} labelledBy={titleId}>
        <form action={formAction} noValidate>
          <ModalShell
            titleId={titleId}
            icon={Announcement02}
            title="Post a notice"
            description="Broadcast to learners and staff."
            submitLabel="Publish notice"
            pending={pending}
            onCancel={close}
          >
            <Input
              name="title"
              label="Title"
              placeholder="e.g. Bitcoin Seminar #24 Scheduled"
              error={state?.fieldErrors?.title?.[0]}
            />
            <ChipGroup
              name="type"
              label="Type"
              options={NOTICE_TYPE_OPTIONS}
              value={type}
              onChange={setType}
              error={state?.fieldErrors?.type?.[0]}
            />
            <Textarea
              name="message"
              label="Message"
              rows={5}
              placeholder="Write your announcement..."
              error={state?.fieldErrors?.message?.[0]}
            />
            <Input
              name="audience"
              label="Audience"
              placeholder="Search and select audience label"
              leadingIcon={<SearchLg className="text-gray-500" />}
            />
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
