"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus, Trash01 } from "@/components/icons";
import { useStepGuard } from "@/components/admin/pathway/use-pathway-draft";
import {
  WeekSummary,
  WizardFooter,
  WizardSection,
  WizardShell,
} from "@/components/admin/pathway/wizard-shell";
import { curriculumComplete, stepHref } from "@/components/admin/pathway/wizard-steps";
import { weekLabel } from "@/lib/types/pathways";
import { AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { DragHandle, useReorder } from "@/components/ui/drag-handle";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { TIME_ZONES, guessTimeZone } from "@/lib/data/timezones";
import { addWeek, moveWeek, removeWeek, updateWeek } from "@/lib/pathway-draft-store";
import type { DraftWeek } from "@/lib/pathway-draft-store";
import {
  MAX_DESCRIPTION_CHARS,
  PUBLISH_TIMINGS,
  type PublishTiming,
} from "@/lib/validation/pathway-options";

const zoneLabel = (value: string) => TIME_ZONES.find((z) => z.value === value)?.label ?? value;

/** Step 2, Curriculum — Figma 12489:82037. */
export default function PathwayCurriculumStep() {
  const { draft, ready } = useStepGuard("curriculum");
  const router = useRouter();
  const [openWeek, setOpenWeek] = useState<string | null>(null);

  const reorder = useReorder(draft.weeks.length, moveWeek);

  // Guarded steps paint nothing while the redirect is in flight, rather than
  // flashing a form the draft cannot fill.
  if (!ready) return null;

  function onAddWeek() {
    const zone = guessTimeZone() ?? "";
    const id = addWeek(zone, zone ? zoneLabel(zone) : "");
    setOpenWeek(id);
  }

  return (
    <WizardShell
      current="curriculum"
      footer={
        <WizardFooter cancel>
          <Button
            size="md"
            disabled={!curriculumComplete(draft)}
            onClick={() => router.push(stepHref("lectures"))}
          >
            Next
            <ArrowRight />
          </Button>
        </WizardFooter>
      }
    >
      <WizardSection
        title="Curriculum (Week-by-Week Outline)"
        description="Setup the weekly class structure"
        actions={
          <Button variant="secondary" size="sm" onClick={onAddWeek}>
            <Plus className="size-5" />
            Add week
          </Button>
        }
      >
        {reorder.liveRegion}
        {draft.weeks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-gray-500">
            No weeks yet. Add the first one to outline the pathway.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {draft.weeks.map((week, index) => (
              <li
                key={week.id}
                {...reorder.rowProps(index)}
                className="data-[drop-target]:opacity-60"
              >
                <WeekRow
                  week={week}
                  label={weekLabel(index)}
                  open={openWeek === week.id}
                  onOpenChange={(next) => setOpenWeek(next ? week.id : null)}
                  handleProps={reorder.handleProps(index, weekLabel(index))}
                />
              </li>
            ))}
          </ul>
        )}
      </WizardSection>
    </WizardShell>
  );
}

function WeekRow({
  week,
  label,
  open,
  onOpenChange,
  handleProps,
}: {
  week: DraftWeek;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  handleProps: React.ComponentProps<typeof DragHandle>;
}) {
  const set = (patch: Partial<Omit<DraftWeek, "id" | "items">>) => updateWeek(week.id, patch);

  return (
    <AccordionItem
      open={open}
      onOpenChange={onOpenChange}
      summary={
        <>
          <DragHandle {...handleProps} />
          <WeekSummary label={label} title={week.title} />
        </>
      }
      actions={
        <Button
          variant="danger"
          size="icon-sm"
          onClick={() => removeWeek(week.id)}
          aria-label={`Remove ${label}`}
        >
          <Trash01 className="size-4" />
        </Button>
      }
    >
      <div className="flex flex-col gap-4 p-4">
        <Input
          label="Title"
          placeholder="eg. Week 1"
          value={week.title}
          maxLength={100}
          onChange={(event) => set({ title: event.target.value })}
        />
        <Textarea
          label="Brief Description"
          placeholder="Write your short description…"
          hint={`${MAX_DESCRIPTION_CHARS} characters max`}
          rows={3}
          maxLength={MAX_DESCRIPTION_CHARS}
          value={week.description}
          onChange={(event) => set({ description: event.target.value })}
        />

        <Toggle
          bordered={false}
          // "availablity" and "enrollment" are the comp's spellings; corrected,
          // and the rest of the app says "enrolment".
          label="Set availability to a specific date or number of days after enrolment"
          checked={week.scheduled}
          onChange={(scheduled) => set({ scheduled })}
        />

        {week.scheduled && (
          <div className="flex flex-col gap-4">
            <ChipGroup
              name={`publish-by-${week.id}`}
              label="Publish by"
              options={PUBLISH_TIMINGS}
              value={week.publishBy}
              onChange={(value) => set({ publishBy: value as PublishTiming })}
            />

            {week.publishBy === "date" ? (
              <>
                <Select
                  label="Timezone"
                  placeholder="Select a timezone"
                  options={TIME_ZONES}
                  value={week.timezone}
                  onChange={(event) =>
                    set({
                      timezone: event.target.value,
                      // Carried so the Review step can print the zone without
                      // importing the 418-entry table.
                      timezoneLabel: zoneLabel(event.target.value),
                    })
                  }
                />
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Date"
                    type="date"
                    value={week.date}
                    onChange={(event) => set({ date: event.target.value })}
                  />
                  <Input
                    label="Time"
                    type="time"
                    value={week.time}
                    onChange={(event) => set({ time: event.target.value })}
                  />
                </div>
              </>
            ) : (
              <Input
                label="Days after enrolment"
                type="number"
                inputMode="numeric"
                min={0}
                max={365}
                placeholder="7"
                value={week.daysAfterEnrolment}
                onChange={(event) => set({ daysAfterEnrolment: event.target.value })}
              />
            )}
          </div>
        )}
      </div>
    </AccordionItem>
  );
}
