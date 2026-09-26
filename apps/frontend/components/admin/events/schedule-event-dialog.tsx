"use client";

import { useActionState, useId, useState } from "react";
import { scheduleEvent } from "@/app/actions/events";
import { AudiencePicker } from "@/components/admin/audience-picker";
import { ModalShell } from "@/components/admin/modal-shell";
import { CalendarPlus02 } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/types/action-state";
import { type AudienceLabel } from "@/lib/validation/admin-options";
import { EVENT_TYPES, EVENT_TYPE_OPTIONS } from "@/lib/validation/event-options";

/**
 * "Schedule Event" — Figma 12489:74335.
 *
 * The only 780px modal in the admin; every other one is 458. `ModalShell`
 * takes a two-value `width` union rather than an open `className`, so the set
 * of widths stays closed.
 *
 * Exports only the trigger, so the card that hosts it stays a server
 * component — the `PostNoticeButton` / `CreateCohortButton` shape.
 *
 * Every field is controlled, for the reason `post-notice-dialog.tsx` now
 * documents: React resets a `<form action>`'s uncontrolled fields when the
 * action settles, including on validation failure.
 *
 * The date and time inputs keep their native picker indicators rather than
 * drawing the comp's calendar and clock glyphs beside them. That is the call
 * Create Cohort already made for its date range: Chrome renders its own
 * control inside the field, and two calendar glyphs in one input is worse than
 * the comp's one.
 */
export function ScheduleEventButton(props: Omit<ButtonProps, "children" | "onClick">) {
  const [open, setOpen] = useState(false);
  const titleId = useId();

  const [title, setTitle] = useState("");
  const [type, setType] = useState<string>(EVENT_TYPES[0]);
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState<AudienceLabel[]>(["All users"]);

  function close() {
    setTitle("");
    setType(EVENT_TYPES[0]);
    setDate("");
    setStartTime("");
    setEndTime("");
    setLocation("");
    setCapacity("");
    setDescription("");
    setAudience(["All users"]);
    setOpen(false);
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await scheduleEvent(prev, formData);
      if (!next) close();
      return next;
    },
    null,
  );

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)} {...props}>
        <CalendarPlus02 className="size-5" />
        Schedule event
      </Button>

      <Dialog open={open} onClose={close} labelledBy={titleId}>
        <form action={formAction} noValidate>
          <ModalShell
            titleId={titleId}
            icon={CalendarPlus02}
            title="Schedule Event"
            width="lg"
            submitLabel="Schedule event"
            pending={pending}
            onCancel={close}
          >
            <Input
              name="title"
              label="Title"
              placeholder="e.g. Bitcoin Seminar #24 Scheduled"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              error={state?.fieldErrors?.title?.[0]}
            />
            <ChipGroup
              name="type"
              label="Type"
              options={EVENT_TYPE_OPTIONS}
              value={type}
              onChange={setType}
              error={state?.fieldErrors?.type?.[0]}
            />

            <div className="grid grid-cols-3 gap-4">
              <Input
                type="date"
                name="date"
                label="Date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                error={state?.fieldErrors?.date?.[0]}
                containerClassName="min-w-0"
              />
              <Input
                type="time"
                name="startTime"
                label="Start time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                error={state?.fieldErrors?.startTime?.[0]}
                containerClassName="min-w-0"
              />
              <Input
                type="time"
                name="endTime"
                label="End time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                error={state?.fieldErrors?.endTime?.[0]}
                containerClassName="min-w-0"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                name="location"
                label="Location or call link"
                placeholder="Zoom/Meet/Jitsi link or room name"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                error={state?.fieldErrors?.location?.[0]}
                containerClassName="min-w-0"
              />
              <Input
                type="number"
                inputMode="numeric"
                name="capacity"
                label="Capacity"
                placeholder="50"
                value={capacity}
                onChange={(event) => setCapacity(event.target.value)}
                error={state?.fieldErrors?.capacity?.[0]}
                containerClassName="min-w-0"
              />
            </div>

            <AudiencePicker
              selected={audience}
              onChange={setAudience}
              error={state?.fieldErrors?.audience?.[0]}
            />

            <Textarea
              name="description"
              label="Description"
              rows={5}
              placeholder="What should attendees expect?"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              error={state?.fieldErrors?.description?.[0]}
            />
          </ModalShell>
        </form>
      </Dialog>
    </>
  );
}
