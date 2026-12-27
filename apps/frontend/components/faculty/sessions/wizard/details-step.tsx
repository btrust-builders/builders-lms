"use client";

import { useEffect } from "react";
import { Plus } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { RemoveButton } from "@/components/ui/remove-button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { WizardSection } from "@/components/ui/wizard/wizard-shell";
import { SessionWizardShell } from "@/components/faculty/sessions/wizard/session-wizard-shell";
import { useStepGuard } from "@/components/faculty/sessions/wizard/use-session-draft";
import {
  dateInRange,
  durationMinutes,
  endsAfterStart,
  sessionDateRange,
  wholeIn,
} from "@/components/faculty/sessions/wizard/wizard-steps";
import { TIME_ZONES, guessTimeZone } from "@/lib/data/timezones";
import {
  addRow,
  emptyAgendaItem,
  emptyChecklistItem,
  removeRow,
  setCohort,
  updateDraft,
  updateRow,
} from "@/lib/session-draft-store";
import {
  AGENDA_MINUTES,
  MAX_SESSION_ITEMS,
  SESSION_CAPACITY,
  SESSION_DESCRIPTION_MAX_LENGTH,
  SESSION_ITEM_MAX_LENGTH,
  SESSION_LOCATION_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
} from "@/lib/validation/live-session-options";

export interface SchedulableCohort {
  slug: string;
  title: string;
  startDate: string;
  endDate: string;
}

const ZONE_OPTIONS = TIME_ZONES.map(({ value, label }) => ({ value, label }));

/**
 * The zones offered, with the chosen one added when the list lacks it (the
 * browser may guess "UTC", which the list of named zones does not hold) — a
 * native select showing a value it has no option for shows the first option
 * instead, here Pacific/Midway, while the draft holds another.
 */
const zoneOptions = (zone: string) =>
  zone === "" || ZONE_OPTIONS.some((o) => o.value === zone)
    ? ZONE_OPTIONS
    : [{ value: zone, label: zone }, ...ZONE_OPTIONS];

/**
 * Step 1, Details — Figma 13728:174368: title, date and times (with the
 * comp's duration note), location, capacity, description, the agenda (its
 * total in the badge) and the After Session Checklist.
 *
 * Deviations: a Cohort select first — a session belongs to one cohort, filled
 * in when the wizard was started from that cohort's tab — and a Time zone,
 * defaulting to the browser's, since a session's times are wall-clock in a
 * zone. The date is bounded by the cohort's dates.
 *
 * Changing the cohort drops the participants and breakout groups chosen from
 * the old one.
 */
export function DetailsStep({ cohorts, failed }: { cohorts: SchedulableCohort[]; failed: boolean }) {
  const { draft, ready } = useStepGuard("details");

  // The zone defaults to the browser's, once, on the client.
  useEffect(() => {
    if (ready && draft.timezone === "") updateDraft({ timezone: guessTimeZone() ?? "UTC" });
  }, [ready, draft.timezone]);

  if (!ready) return null;

  const minutes = durationMinutes(draft.startTime, draft.endTime);
  const agendaMinutes = draft.agenda.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);
  const dates = sessionDateRange(draft);
  const dateBad = draft.date !== "" && !dateInRange(draft);
  const capacityBad = draft.capacity.trim() !== "" && !wholeIn(draft.capacity, SESSION_CAPACITY);

  return (
    <SessionWizardShell current="details">
      <WizardSection title="Session Details">
        {failed && <FormError error="Your cohorts could not be loaded. Refresh to try again." />}
        <Select
          label="Cohort"
          placeholder="Choose a cohort"
          options={cohorts.map((c) => ({ value: c.slug, label: c.title }))}
          value={draft.cohort}
          onChange={(event) => setCohort(cohorts.find((c) => c.slug === event.target.value) ?? null)}
        />
        <Input
          label="Title"
          placeholder="Week 4 Live Session - Script & Transactions"
          maxLength={SESSION_TITLE_MAX_LENGTH}
          value={draft.title}
          onChange={(event) => updateDraft({ title: event.target.value })}
        />
        <div className="grid grid-cols-3 gap-3">
          <Input
            label="Date"
            type="date"
            min={dates.min}
            max={dates.max || undefined}
            value={draft.date}
            error={
              dateBad
                ? `Between ${dates.min}${dates.max ? ` and ${dates.max}` : ""}, the cohort's dates.`
                : undefined
            }
            onChange={(event) => updateDraft({ date: event.target.value })}
          />
          <Input
            label="Start time"
            type="time"
            value={draft.startTime}
            onChange={(event) => updateDraft({ startTime: event.target.value })}
          />
          <Input
            label="End time"
            type="time"
            value={draft.endTime}
            onChange={(event) => updateDraft({ endTime: event.target.value })}
          />
        </div>
        {minutes !== null &&
          (minutes <= 0 ? (
            <Callout tone="error">The session must end after it starts.</Callout>
          ) : endsAfterStart(draft) === false ? (
            <Callout tone="error">
              The clocks change that night in this time zone, so this session would end before it
              starts. Choose other times.
            </Callout>
          ) : (
            <Callout>Meeting duration is {minutes} mins</Callout>
          ))}
        <Select
          label="Time zone"
          options={zoneOptions(draft.timezone)}
          value={draft.timezone}
          onChange={(event) => updateDraft({ timezone: event.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Location or call link"
            placeholder="Zoom/Meet/Jitsi link or room name"
            maxLength={SESSION_LOCATION_MAX_LENGTH}
            value={draft.location}
            onChange={(event) => updateDraft({ location: event.target.value })}
          />
          <Input
            label="Capacity"
            type="number"
            inputMode="numeric"
            min={SESSION_CAPACITY.min}
            max={SESSION_CAPACITY.max}
            placeholder="50"
            value={draft.capacity}
            error={capacityBad ? `Between ${SESSION_CAPACITY.min} and ${SESSION_CAPACITY.max}.` : undefined}
            onChange={(event) => updateDraft({ capacity: event.target.value })}
          />
        </div>
        <Textarea
          label="Description"
          placeholder="What should attendees expect?"
          rows={4}
          maxLength={SESSION_DESCRIPTION_MAX_LENGTH}
          value={draft.description}
          onChange={(event) => updateDraft({ description: event.target.value })}
        />
      </WizardSection>

      <section className="flex flex-col gap-4">
        <CardHeader
          title="Agenda"
          badge={<Badge>{agendaMinutes} mins</Badge>}
          actions={
            <AddButton
              label="Add agenda item"
              disabled={draft.agenda.length >= MAX_SESSION_ITEMS}
              onClick={() => addRow("agenda", emptyAgendaItem())}
            />
          }
          divider
        />
        {draft.agenda.map((item, index) => (
          <div key={item.id} className="flex items-start gap-3">
            <Input
              aria-label={`Agenda item ${index + 1}`}
              containerClassName="flex-1"
              placeholder="Walkthrough: how a P2WPKH input is validated"
              maxLength={SESSION_ITEM_MAX_LENGTH}
              value={item.title}
              onChange={(event) => updateRow("agenda", item.id, { title: event.target.value })}
            />
            <Input
              aria-label={`Agenda item ${index + 1} minutes`}
              containerClassName="w-28"
              type="number"
              inputMode="numeric"
              min={AGENDA_MINUTES.min}
              max={AGENDA_MINUTES.max}
              placeholder="10"
              trailingAdornment={<span className="text-sm text-gray-500">min</span>}
              value={item.minutes}
              onChange={(event) => updateRow("agenda", item.id, { minutes: event.target.value })}
            />
            <RemoveButton label={`Remove agenda item ${index + 1}`} onClick={() => removeRow("agenda", item.id)} />
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-4">
        <CardHeader
          title="After Session Checklist"
          actions={
            <AddButton
              label="Add checklist item"
              disabled={draft.checklist.length >= MAX_SESSION_ITEMS}
              onClick={() => addRow("checklist", emptyChecklistItem())}
            />
          }
          divider
        />
        {draft.checklist.map((item, index) => (
          <div key={item.id} className="flex items-start gap-3">
            <Input
              aria-label={`Checklist item ${index + 1}`}
              containerClassName="flex-1"
              placeholder="Upload recording"
              maxLength={SESSION_ITEM_MAX_LENGTH}
              value={item.label}
              onChange={(event) => updateRow("checklist", item.id, { label: event.target.value })}
            />
            <RemoveButton
              label={`Remove checklist item ${index + 1}`}
              onClick={() => removeRow("checklist", item.id)}
            />
          </div>
        ))}
      </section>
    </SessionWizardShell>
  );
}

function AddButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }) {
  return (
    <Button variant="secondary" size="sm" aria-label={label} disabled={disabled} onClick={onClick}>
      <Plus className="size-5" />
      Add
    </Button>
  );
}
