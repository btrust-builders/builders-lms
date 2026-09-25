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
import { stepHref } from "@/components/admin/pathway/wizard-steps";
import { weekLabel } from "@/lib/types/pathways";
import { AccordionItem } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { DragHandle, useReorder } from "@/components/ui/drag-handle";
import { Input } from "@/components/ui/input";
import { addItem, moveItem, removeItem, updateItem } from "@/lib/pathway-draft-store";
import type { DraftWeek } from "@/lib/pathway-draft-store";

/**
 * Step 3, Lectures — Figma 12489:82553.
 *
 * Skippable by design ("This step can be skipped and done later"), so it adds
 * no completeness condition of its own and Skip is a plain forward navigation
 * rather than anything that discards work.
 */
export default function PathwayLecturesStep() {
  const { draft, ready } = useStepGuard("lectures");
  const router = useRouter();
  const [openWeek, setOpenWeek] = useState<string | null>(draft.weeks[0]?.id ?? null);

  if (!ready) return null;

  const next = () => router.push(stepHref("review"));

  return (
    <WizardShell
      current="lectures"
      footer={
        <WizardFooter cancel>
          <Button variant="brand" size="md" onClick={next}>
            Skip
          </Button>
          <Button size="md" onClick={next}>
            Next
            <ArrowRight />
          </Button>
        </WizardFooter>
      }
    >
      <WizardSection
        title="Lectures"
        description={
          <>
            Add lectures titles and descriptions for each week configured.
            <br />
            This step can be skipped and done later.
          </>
        }
      >
        <ul className="flex flex-col gap-4">
          {draft.weeks.map((week, index) => (
            <li key={week.id}>
              <WeekLectures
                week={week}
                label={weekLabel(index)}
                open={openWeek === week.id}
                onOpenChange={(next) => setOpenWeek(next ? week.id : null)}
              />
            </li>
          ))}
        </ul>
      </WizardSection>
    </WizardShell>
  );
}

function WeekLectures({
  week,
  label,
  open,
  onOpenChange,
}: {
  week: DraftWeek;
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const reorder = useReorder(week.items.length, (from, to) => moveItem(week.id, from, to));

  return (
    <AccordionItem
      open={open}
      onOpenChange={onOpenChange}
      summary={
        <>
          <WeekSummary label={label} title={week.title} count={week.items.length} />
        </>
      }
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            addItem(week.id);
            if (!open) onOpenChange(true);
          }}
        >
          <Plus className="size-5" />
          Add item
        </Button>
      }
    >
      <div className="flex flex-col gap-3 p-4">
        {reorder.liveRegion}
        {week.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-500">No items in this week yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {week.items.map((item, index) => (
              <li
                key={item.id}
                {...reorder.rowProps(index)}
                className="flex items-center gap-3 rounded-lg border border-gray-200 p-3 data-[drop-target]:opacity-60"
              >
                <DragHandle {...reorder.handleProps(index, item.title || `Item ${index + 1}`)} />
                <Input
                  value={item.title}
                  onChange={(event) => updateItem(week.id, item.id, { title: event.target.value })}
                  aria-label={`Lecture item ${index + 1} title`}
                  placeholder="e.g. Study Materials"
                  containerClassName="min-w-0 flex-1"
                  controlClassName="h-10 shadow-none"
                />
                <Button
                  variant="danger"
                  size="icon-sm"
                  onClick={() => removeItem(week.id, item.id)}
                  aria-label={`Remove lecture item ${index + 1}`}
                >
                  <Trash01 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AccordionItem>
  );
}
