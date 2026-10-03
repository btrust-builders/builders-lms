"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import {
  autoGenerateForAllCohortsAction,
  autoGenerateForCohortAction,
} from "@/app/actions/groups";
import { CapacityInput } from "@/components/admin/capacity-input";
import { ModalShell } from "@/components/admin/modal-shell";
import { Folder, Stars02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import type { ActionState } from "@/lib/types/action-state";
import {
  DEFAULT_GROUP_CAPACITY,
  MAX_GROUP_CAPACITY,
  MIN_GROUP_CAPACITY,
} from "@/lib/validation/group-options";

type Which = null | "cohort" | "all";

/**
 * "Auto-generate" — Figma 12489:91778 (the menu, misnamed "Bulk action
 * dropdown" in the file), 74656 (specific cohort) and 74790 (all cohorts).
 *
 * The menu and both dialogs live in one module because the menu is the only
 * thing that knows which dialog is which, and there is nowhere else for that
 * state to live. That deviates from the trigger-only shape the other dialogs
 * use, but the effect is the same: `app/admin/groups/(index)/page.tsx` imports one
 * thing and stays a server component.
 *
 * `DropdownMenu` runs `onSelect` and then `hidePopover()` synchronously, so the
 * popover has left the top layer before `<dialog>.showModal()` enters it. That
 * ordering is what keeps the two out of each other's way, and it is verified in
 * the browser rather than assumed.
 */
export function AutoGenerateMenu({
  cohortOptions,
  defaultCohortSlug,
}: {
  cohortOptions: readonly SelectOption[];
  /** The index's selected tab, so the modal opens on the cohort in view. */
  defaultCohortSlug?: string;
}) {
  const [open, setOpen] = useState<Which>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  /**
   * Put focus back on the trigger when a dialog closes.
   *
   * `<dialog>` restores focus to whatever held it when `showModal()` ran, and
   * here that was a menu item inside a popover that has since closed — so the
   * platform's restore lands on `<body>` and the keyboard user loses their
   * place. Measured, not assumed. The other dialogs in the admin open straight
   * from a button, which is why none of them needs this.
   */
  const close = () => {
    setOpen(null);
    triggerRef.current?.focus();
  };

  return (
    <>
      <DropdownMenu
        label="Auto-generate"
        width={214}
        items={[
          { key: "all", label: "For all cohorts", onSelect: () => setOpen("all") },
          { key: "cohort", label: "For specific cohort", onSelect: () => setOpen("cohort") },
        ]}
        renderTrigger={(props) => (
          <Button ref={triggerRef} variant="secondary" size="sm" {...props}>
            <Stars02 className="size-5" />
            Auto-generate
          </Button>
        )}
      />
      <CohortDialog
        open={open === "cohort"}
        onClose={close}
        cohortOptions={cohortOptions}
        defaultCohortSlug={defaultCohortSlug}
      />
      <AllCohortsDialog open={open === "all"} onClose={close} />
    </>
  );
}

function CohortDialog({
  open,
  onClose,
  cohortOptions,
  defaultCohortSlug,
}: {
  open: boolean;
  onClose: () => void;
  cohortOptions: readonly SelectOption[];
  defaultCohortSlug?: string;
}) {
  const titleId = useId();
  const [cohortSlug, setCohortSlug] = useState(defaultCohortSlug ?? "");
  const [discordChannel, setDiscordChannel] = useState("");
  const [capacity, setCapacity] = useState(DEFAULT_GROUP_CAPACITY);
  const cohortRef = useRef<HTMLSelectElement>(null);

  function close() {
    setCohortSlug(defaultCohortSlug ?? "");
    setDiscordChannel("");
    setCapacity(DEFAULT_GROUP_CAPACITY);
    onClose();
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await autoGenerateForCohortAction(prev, formData);
      if (!next) close();
      return next;
    },
    null,
  );

  // The same re-assert `create-cohort-dialog.tsx` documents: React renders no
  // `selected` attribute, so the post-action form reset drops the select to the
  // first enabled option while state still holds the old one — and the run
  // would then target the wrong cohort.
  useEffect(() => {
    const select = cohortRef.current;
    if (select && select.value !== cohortSlug) select.value = cohortSlug;
  }, [state, cohortSlug]);

  return (
    <Dialog open={open} onClose={close} labelledBy={titleId}>
      <form action={formAction} noValidate>
        <ModalShell
          titleId={titleId}
          icon={Folder}
          title="Auto-generate groups for a specific cohort"
          description="This randomly creates groups, names them and fills learners based on the selected cohort"
          submitLabel="Auto-generate"
          pending={pending}
          onCancel={close}
        >
          <Select
            ref={cohortRef}
            name="cohortSlug"
            label="Select Cohort"
            placeholder="Select cohort"
            options={cohortOptions}
            value={cohortSlug}
            onChange={(event) => setCohortSlug(event.target.value)}
            error={state?.fieldErrors?.cohortSlug?.[0]}
            containerClassName="min-w-0"
          />
          {/* One field for a run that makes many groups, so it is a base: each
              group takes its own letter. The comp's placeholder already ends in
              the first group's letter, and there is no per-group edit surface. */}
          <Input
            name="discordChannel"
            label="Link Discord (Optional)"
            placeholder="#mb-cohort1-hgA"
            value={discordChannel}
            onChange={(event) => setDiscordChannel(event.target.value)}
            error={state?.fieldErrors?.discordChannel?.[0]}
          />
          <CapacityInput
            label="Capacity (Optional)"
            value={capacity}
            onChange={setCapacity}
            min={MIN_GROUP_CAPACITY}
            max={MAX_GROUP_CAPACITY}
            error={state?.fieldErrors?.capacity?.[0]}
          />
        </ModalShell>
      </form>
    </Dialog>
  );
}

/**
 * The all-cohorts run — a confirmation, not a form. Zero inputs, and the only
 * modal in the band whose featured glyph differs (`stars-02`, not `folder`).
 * Implemented as drawn, and recorded, so nobody normalises it later.
 */
function AllCohortsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const titleId = useId();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(async () => {
    const next = await autoGenerateForAllCohortsAction();
    if (!next) onClose();
    return next;
  }, null);

  return (
    <Dialog open={open} onClose={onClose} labelledBy={titleId}>
      <form action={formAction} noValidate>
        <ModalShell
          titleId={titleId}
          icon={Stars02}
          title="Auto-generate groups for all cohorts"
          description="This randomly creates groups, names them and fills learners across all cohorts. You will need to link a Discord channel to each group manually."
          submitLabel="Auto-generate"
          pending={pending}
          onCancel={onClose}
        >
          {/* The only child, and only when there is something to say — the
              panel is 330 tall with none. */}
          {state?.error ? <p className="text-sm text-red-500">{state.error}</p> : null}
        </ModalShell>
      </form>
    </Dialog>
  );
}
