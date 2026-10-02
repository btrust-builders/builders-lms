"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { createCohort } from "@/app/actions/cohorts";
import { CapacityInput } from "@/components/admin/capacity-input";
import { FacultyPicker } from "@/components/admin/cohort/faculty-picker";
import { ModalShell } from "@/components/admin/modal-shell";
import { Award01, Plus } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import type { ActionState } from "@/lib/types/action-state";
import { MIN_CAPACITY } from "@/lib/validation/cohort-options";
import type { PersonOptionResponse } from "@builders-lms/api-types";

/**
 * "Create Cohort" — Figma 12489:74924 (Add Faculty off) / 12489:75054 (on).
 *
 * Like InviteUsersButton and PostNoticeButton, this exports only the trigger,
 * so the Cohorts page stays a server component.
 *
 * `pathwayOptions` and `facultyOptions` arrive as props: both are tables now,
 * the page fetches them, and a client component cannot call the API.
 *
 * DESIGN DEVIATION, agreed with the user: the comp has one "Start & End Date"
 * field opening a two-month range calendar (12489:92490). This is two native
 * date inputs. Building that calendar means month grids, range state, hover
 * preview and a keyboard grid, with no primitive here to build it on; the
 * native inputs give the platform picker, keyboard entry and locale formatting
 * for nothing, and `end >= start` is validated on the server either way.
 */
export function CreateCohortButton({
  pathwayOptions,
  facultyOptions,
  ...props
}: Omit<ButtonProps, "children" | "onClick"> & {
  pathwayOptions: readonly SelectOption[];
  facultyOptions: readonly PersonOptionResponse[];
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const [pathwaySlug, setPathwaySlug] = useState("");
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [capacity, setCapacity] = useState(MIN_CAPACITY);
  const [addFaculty, setAddFaculty] = useState(false);
  const [facultyIds, setFacultyIds] = useState<string[]>([]);
  const pathwayRef = useRef<HTMLSelectElement>(null);

  /**
   * Every field is controlled, which looks like more state than it needs —
   * it is not. React resets a `<form action={...}>`'s UNCONTROLLED fields once
   * the action completes, and that includes the case where the action came
   * back with validation errors. Leave the title uncontrolled and a rejected
   * submission hands the admin an empty box with "Give the cohort a title"
   * under it, having just deleted the title they typed.
   *
   * The flip side is that `Dialog` unmounting its children no longer clears
   * anything, so `close()` has to reset all of it by hand or the next open
   * still shows the last attempt.
   */
  function close() {
    setPathwaySlug("");
    setTitle("");
    setStartDate("");
    setEndDate("");
    setCapacity(MIN_CAPACITY);
    setAddFaculty(false);
    setFacultyIds([]);
    setOpen(false);
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await createCohort(prev, formData);
      if (!next) close();
      return next;
    },
    null,
  );

  /**
   * Put the pathway back after a rejected submit.
   *
   * React resets the form once the action completes. For a controlled text
   * input that is harmless — React renders a `value` attribute, so the reset
   * restores the value the field already had. It does NOT render `selected` on
   * an `<option>`, so a `<select>` resets to the browser default instead,
   * which here is the first *enabled* option, because the placeholder is
   * disabled. React's own value prop has not changed, so it never re-syncs,
   * and the control silently desyncs from its state: the box reads "Mastering
   * Bitcoin" while the form holds "rust-for-bitcoiners". Correct the
   * validation error, submit again, and the cohort is created on the wrong
   * pathway.
   *
   * The reset lands after React has committed the error render, so a `key`
   * remount does not survive it and this has to run afterwards. Writing to the
   * DOM rather than to state is also what keeps it clear of
   * `react-hooks/set-state-in-effect`.
   *
   * Create Group's dialog carries the same effect, for the same reason. If a
   * third form-action dialog with a `<select>` appears, the effect is the thing
   * to share — not the dialog.
   */
  useEffect(() => {
    const select = pathwayRef.current;
    if (select && select.value !== pathwaySlug) select.value = pathwaySlug;
  }, [state, pathwaySlug]);

  return (
    <>
      <Button onClick={() => setOpen(true)} {...props}>
        <Plus className="size-4" />
        Create Cohort
      </Button>

      <Dialog open={open} onClose={close} labelledBy={titleId}>
        <form action={formAction} noValidate>
          <ModalShell
            titleId={titleId}
            icon={Award01}
            title="Create Cohort"
            submitLabel="Create"
            pending={pending}
            onCancel={close}
          >
            <Select
              ref={pathwayRef}
              name="pathwaySlug"
              label="Select Pathway"
              placeholder="Select pathway"
              options={pathwayOptions}
              value={pathwaySlug}
              onChange={(event) => setPathwaySlug(event.target.value)}
              error={state?.fieldErrors?.pathwaySlug?.[0]}
              // A native <select> is sized by its widest option, and "Start
              // Your Career in BOSS Challenge" is long enough to widen the
              // 458px panel if anything in the chain can grow.
              containerClassName="min-w-0"
            />

            <Input
              name="title"
              label="Cohort Title"
              placeholder="e.g. MB - Cohort 1"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={state?.fieldErrors?.title?.[0]}
            />

            {/* Two fields where the comp draws one — see the docblock. */}
            <div className="flex gap-3">
              <Input
                type="date"
                name="startDate"
                label="Start Date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                error={state?.fieldErrors?.startDate?.[0]}
                containerClassName="min-w-0 flex-1"
              />
              <Input
                type="date"
                name="endDate"
                label="End Date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                // A courtesy only — the server re-validates the ordering.
                min={startDate || undefined}
                error={state?.fieldErrors?.endDate?.[0]}
                containerClassName="min-w-0 flex-1"
              />
            </div>

            <CapacityInput
              value={capacity}
              onChange={setCapacity}
              error={state?.fieldErrors?.capacity?.[0]}
            />

            <Toggle
              checked={addFaculty}
              onChange={(next) => {
                setAddFaculty(next);
                // Unmounting stops the hidden inputs submitting, but leaving
                // the state would silently resurrect the old picks on re-enable.
                if (!next) setFacultyIds([]);
              }}
              label="Add Faculty"
              bordered={false}
            />

            {addFaculty ? (
              <FacultyPicker
                options={facultyOptions}
                selected={facultyIds}
                onChange={setFacultyIds}
              />
            ) : null}
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
