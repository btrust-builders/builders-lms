"use client";

import { useId, useState, useTransition } from "react";
import { deleteGroupAction } from "@/app/actions/groups";
import { ModalShell } from "@/components/admin/modal-shell";
import { Trash01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form-actions";
import { Dialog } from "@/components/ui/dialog";

/**
 * Delete a group — Figma 12489:91164, behind a confirmation the design does
 * not draw.
 *
 * Wired, unlike the cohort header's Archive, and the difference is what happens
 * afterwards. Archive is disabled because there is no Archived state to land
 * in: the record would go on rendering as Live with nowhere to find it. A
 * deleted group *should* vanish, its members go back to the cohort ungrouped
 * (the mutator clears `homegroup` first, so nobody is stranded), and the
 * destination — the index — already exists. It is also the only undo for an
 * all-cohorts Auto-generate run, which can create twenty-odd records at once.
 *
 * The confirm invents no visual language: the same 458px `ModalShell` the other
 * four dialogs use, with the submit in `danger` so a near-black "Delete" is not
 * sitting beside a white "Cancel".
 */
export function DeleteGroupButton({
  groupSlug,
  groupName,
  memberCount,
  cohortTitle,
}: {
  groupSlug: string;
  groupName: string;
  memberCount: number;
  cohortTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const titleId = useId();

  return (
    <>
      <Button variant="danger" size="sm" onClick={() => setOpen(true)}>
        <Trash01 />
        Delete
      </Button>

      <Dialog open={open} onClose={() => setOpen(false)} labelledBy={titleId}>
        <form
          action={() => {
            // No try/catch: on success `deleteGroupAction` redirects, and
            // redirect throws a NEXT_REDIRECT that a catch would swallow. It
            // only RETURNS on failure, with the message to show.
            start(async () => {
              setError((await deleteGroupAction(groupSlug))?.error ?? null);
            });
          }}
        >
          <ModalShell
            titleId={titleId}
            icon={Trash01}
            title={`Delete ${groupName}?`}
            description={
              memberCount === 0
                ? `${groupName} is empty, so nothing else changes.`
                : `Its ${memberCount} ${memberCount === 1 ? "member" : "members"} go back to ${cohortTitle} ungrouped. They stay enrolled.`
            }
            submitLabel="Delete"
            submitVariant="danger"
            pending={pending}
            onCancel={() => setOpen(false)}
          >
            <FormError error={error} />
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
