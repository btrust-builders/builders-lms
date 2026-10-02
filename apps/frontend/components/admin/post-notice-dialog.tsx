"use client";

import { useActionState, useId, useState } from "react";
import { postNotice } from "@/app/actions/admin";
import { ModalShell } from "@/components/admin/modal-shell";
import { AudiencePicker } from "@/components/admin/audience-picker";
import { Announcement02 } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  MAX_NOTICE_MESSAGE_CHARS,
  MAX_NOTICE_TITLE_CHARS,
  NOTICE_TYPES,
  NOTICE_TYPE_OPTIONS,
  type AudienceLabel,
} from "@/lib/validation/admin-options";
import type { ActionState } from "@/lib/types/action-state";

/**
 * "Post a notice" — Figma "Modal - Post notice - Base form" (12489:72080).
 *
 * Exports the trigger rather than the dialog so the server components that host
 * it — the topbar and the Latest Notices card — stay server components.
 *
 * The Audience field is WIRED, as of the Notices & Events section. It used to
 * render as drawn but inert, on the recorded belief that it needed a list of
 * cohorts, pathways and roles from the separate "Audience search dropdown"
 * frame (12489:92444). That overstated it: the frame is a search box over six
 * fixed role labels and needs no data source at all. See
 * `components/admin/audience-picker.tsx`.
 *
 * EVERY FIELD IS CONTROLLED, and it has to be. React resets a
 * `<form action={...}>`'s uncontrolled fields once the action settles,
 * INCLUDING when it settles with validation errors — so a rejected submit used
 * to hand the admin an empty Title box with "Write a message" underneath it,
 * having just deleted what they typed. Measured before the fix. The same rule
 * is documented in create-cohort-dialog.tsx and create-group-dialog.tsx.
 *
 * There is deliberately no `<select>` re-assert effect here, unlike those two:
 * this modal has no `<select>`, and a pasted-in effect with nothing to
 * re-assert is the next person's confusion.
 */
export function PostNoticeButton(props: Omit<ButtonProps, "children" | "onClick">) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const [title, setTitle] = useState("");
  const [type, setType] = useState<string>(NOTICE_TYPES[0]);
  const [message, setMessage] = useState("");
  // Seeded, so a freshly opened modal is never invalid — the argument
  // `ChipGroup`'s docblock makes for both of its call sites seeding a value.
  const [audience, setAudience] = useState<AudienceLabel[]>(["All users"]);

  // Nothing clears itself any more: every field is controlled, so `Dialog`
  // unmounting its children no longer resets them and `close()` has to.
  function close() {
    setTitle("");
    setType(NOTICE_TYPES[0]);
    setMessage("");
    setAudience(["All users"]);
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
              value={title}
              maxLength={MAX_NOTICE_TITLE_CHARS}
              onChange={(event) => setTitle(event.target.value)}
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
              value={message}
              maxLength={MAX_NOTICE_MESSAGE_CHARS}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Write your announcement..."
              error={state?.fieldErrors?.message?.[0]}
            />
            <AudiencePicker
              selected={audience}
              onChange={setAudience}
              error={state?.fieldErrors?.audience?.[0]}
            />
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
