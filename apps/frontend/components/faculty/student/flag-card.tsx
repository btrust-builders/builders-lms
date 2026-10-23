"use client";

import { useActionState, useState } from "react";
import { flagStudent } from "@/app/actions/faculty";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/types/action-state";
import type { EnrolmentFlag } from "@/lib/types/learners";

/**
 * "Flag At-Risk Status" — Figma 13728:182668. Real: Flag Student sets this
 * enrolment's status to at-risk and stores the note, signed and dated; the
 * history is listed under the form, newest first.
 *
 * The action is called inline with the enrolment id, as every form here calls
 * its action. `blockedReason` is set when the API says the learner cannot be
 * flagged; the form is drawn disabled with the reason rather than left to fail.
 * The comp says the flag notifies administrators; no notification exists, so
 * the copy says what actually happens: the status changes where admins see it.
 *
 * The note is controlled: React resets a `<form action>`'s uncontrolled fields
 * once the action settles, even with errors, which would erase a too-long note
 * or one whose request failed. It is cleared only on success — the rule
 * post-notice-dialog.tsx documents.
 *
 * `history` carries pre-formatted ages from the server, so this client island
 * reads no clock and cannot disagree with the server render.
 */
export function FlagCard({
  enrolmentId,
  blockedReason,
  history,
}: {
  enrolmentId: string;
  blockedReason: string | null;
  history: (EnrolmentFlag & { age: string })[];
}) {
  const [note, setNote] = useState("");
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await flagStudent(enrolmentId, prev, formData);
      if (!next) setNote("");
      return next;
    },
    null,
  );
  const disabled = pending || blockedReason !== null;

  return (
    <Card className="flex flex-col gap-4 border-gray-100 bg-red-25 p-6">
      <CardHeader title="Flag At-Risk Status" divider />
      <p className="text-sm text-gray-500">
        If a student falls behind in weekly check-ins, exhibits declining grades, or lacks platform
        activity, flag them as At-Risk: their status changes to At risk on every roster.
      </p>
      <form action={formAction} className="flex flex-col gap-6">
        <Textarea
          name="note"
          aria-label="Notes for admin"
          placeholder="Add optional notes for admin"
          rows={3}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          disabled={disabled}
          error={state?.fieldErrors?.note?.[0]}
        />
        <div className="flex flex-col gap-2">
          <Button type="submit" variant="danger" size="sm" disabled={disabled} className="w-full">
            {pending ? "Flagging…" : "Flag Student"}
          </Button>
          <FormError error={blockedReason ?? state?.error} className="text-xs" />
        </div>
      </form>
      {history.length > 0 ? (
        <ul className="flex flex-col gap-3 border-t border-gray-200 pt-4" aria-label="Flag history">
          {history.map((flag) => (
            <li key={flag.id} className="flex flex-col gap-1 text-sm">
              <p className="text-xs text-gray-500">
                {flag.author || "Former faculty"} · {flag.age}
              </p>
              <p className="text-gray-700">{flag.note || "No note"}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </Card>
  );
}
