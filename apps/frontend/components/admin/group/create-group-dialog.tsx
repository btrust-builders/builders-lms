"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { cohortLearnerOptionsAction, createGroup } from "@/app/actions/groups";
import { CapacityInput } from "@/components/admin/capacity-input";
import { LearnerPicker } from "@/components/admin/group/learner-picker";
import { ModalShell } from "@/components/admin/modal-shell";
import { Folder, InfoCircle, Plus } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import type { ActionState } from "@/lib/types/action-state";
import {
  DEFAULT_GROUP_CAPACITY,
  MAX_GROUP_CAPACITY,
  MIN_GROUP_CAPACITY,
} from "@/lib/validation/group-options";
import type { PersonOptionResponse } from "@builders-lms/api-types";

/**
 * "Create Group" — Figma 12489:74443 (manual assign on) / 74577 (off).
 *
 * One modal with one boolean swapping about 106px of body, not two modals.
 * Exports only the trigger, so `app/admin/groups/(index)/page.tsx` stays a server
 * component — the `CreateCohortButton` pattern.
 *
 * `cohortOptions` arrives as a prop because Create Cohort mints cohorts at
 * runtime and a client component reading a frozen list would never offer them.
 * The learner roster arrives through an action for a different reason: it is
 * far too big to serialise into every page load.
 */
export function CreateGroupButton({
  cohortOptions,
  ...props
}: Omit<ButtonProps, "children" | "onClick"> & { cohortOptions: readonly SelectOption[] }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const [name, setName] = useState("");
  const [cohortSlug, setCohortSlug] = useState("");
  const [discordChannel, setDiscordChannel] = useState("");
  const [capacity, setCapacity] = useState(DEFAULT_GROUP_CAPACITY);
  const [manualAssign, setManualAssign] = useState(false);
  const [learnerIds, setLearnerIds] = useState<string[]>([]);
  const [learners, setLearners] = useState<PersonOptionResponse[]>([]);
  const [loadingLearners, setLoadingLearners] = useState(false);

  const cohortRef = useRef<HTMLSelectElement>(null);
  /** Guards against a slow reply for a cohort the admin has already moved off. */
  const rosterRequest = useRef(0);

  /**
   * Every field is controlled, and it has to be: React resets a
   * `<form action={...}>`'s UNCONTROLLED fields once the action completes,
   * including when it came back with validation errors. See
   * `create-cohort-dialog.tsx`, which documents the same three rules.
   */
  function close() {
    setName("");
    setCohortSlug("");
    setDiscordChannel("");
    setCapacity(DEFAULT_GROUP_CAPACITY);
    setManualAssign(false);
    setLearnerIds([]);
    setLearners([]);
    setOpen(false);
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await createGroup(prev, formData);
      if (!next) close();
      return next;
    },
    null,
  );

  /**
   * Put the cohort back after a rejected submit. React renders no `selected`
   * attribute on an `<option>`, so the post-action form reset drops the select
   * to the first enabled option while state still holds the old one — and the
   * group would then be created against the wrong cohort. Writing to the DOM
   * rather than to state also keeps this clear of
   * `react-hooks/set-state-in-effect`.
   */
  useEffect(() => {
    const select = cohortRef.current;
    if (select && select.value !== cohortSlug) select.value = cohortSlug;
  }, [state, cohortSlug]);

  // Loaded from the change handler rather than an effect: the cohort can only
  // change through this one control, and setState in an event handler is not
  // subject to the React Compiler's set-state-in-effect rule.
  async function pickCohort(next: string) {
    setCohortSlug(next);
    setLearnerIds([]);
    setLearners([]);
    if (!next) return;
    const request = ++rosterRequest.current;
    setLoadingLearners(true);
    const roster = await cohortLearnerOptionsAction(next);
    if (rosterRequest.current !== request) return;
    setLearners(roster);
    setLoadingLearners(false);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)} {...props}>
        <Plus className="size-5" />
        Create Group
      </Button>

      <Dialog open={open} onClose={close} labelledBy={titleId}>
        <form action={formAction} noValidate>
          <ModalShell
            titleId={titleId}
            icon={Folder}
            title="Create Group"
            submitLabel="Create group"
            pending={pending}
            onCancel={close}
          >
            {/* Labelled "Title" because the comp labels it that; the field is
                `name`, because a group has one. */}
            <Input
              name="name"
              label="Title"
              placeholder="eg. Homegroup A"
              value={name}
              onChange={(event) => setName(event.target.value)}
              error={state?.fieldErrors?.name?.[0]}
            />

            <Select
              ref={cohortRef}
              name="cohortSlug"
              label="Select Cohort"
              placeholder="Select cohort"
              options={cohortOptions}
              value={cohortSlug}
              onChange={(event) => void pickCohort(event.target.value)}
              error={state?.fieldErrors?.cohortSlug?.[0]}
              // A native select is sized by its widest option, and a
              // runtime-created cohort title can be long.
              containerClassName="min-w-0"
            />

            {/* Optional: the card draws an unlinked variant, so requiring this
                would make a drawn state unreachable. */}
            <Input
              name="discordChannel"
              label="Link Discord"
              placeholder="#mb-cohort1-hgA"
              value={discordChannel}
              onChange={(event) => setDiscordChannel(event.target.value)}
              error={state?.fieldErrors?.discordChannel?.[0]}
            />

            <CapacityInput
              value={capacity}
              onChange={setCapacity}
              min={MIN_GROUP_CAPACITY}
              max={MAX_GROUP_CAPACITY}
              error={state?.fieldErrors?.capacity?.[0]}
            />

            <Toggle
              checked={manualAssign}
              onChange={(next) => {
                setManualAssign(next);
                // Unmounting stops the hidden inputs submitting, but leaving
                // the state would resurrect stale picks on re-enable.
                if (!next) setLearnerIds([]);
              }}
              label="Manually assign learners to group"
              bordered={false}
            />

            {manualAssign ? (
              <LearnerPicker
                learners={learners}
                selected={learnerIds}
                onChange={setLearnerIds}
                cohortChosen={Boolean(cohortSlug)}
                loading={loadingLearners}
              />
            ) : (
              /* Rendered as the comp draws it. The autofill it describes is
                 NOT implemented in this slice — Auto-generate is the surface
                 that fills groups, and this is recorded as a deviation rather
                 than quietly made true. */
              <p className="flex items-center gap-2 rounded-lg bg-yellow-50 p-2 text-sm text-yellow-700">
                <InfoCircle className="size-4 shrink-0" />
                This autofills learners to the group
              </p>
            )}

            {state?.fieldErrors?.learnerIds?.[0] ? (
              <p className="text-sm text-red-500">{state.fieldErrors.learnerIds[0]}</p>
            ) : null}
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
