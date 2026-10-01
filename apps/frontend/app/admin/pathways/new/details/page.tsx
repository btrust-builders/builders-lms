"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Plus, UploadCloud } from "@/components/icons";
import { ObjectiveList } from "@/components/admin/pathway/objective-list";
import { useStepGuard } from "@/components/admin/pathway/use-pathway-draft";
import { WizardFooter, WizardSection, WizardShell } from "@/components/admin/pathway/wizard-shell";
import {
  detailsComplete,
  durationWeeksValid,
  stepHref,
} from "@/components/admin/pathway/wizard-steps";
import { Button } from "@/components/ui/button";
import { ChipGroup } from "@/components/ui/chip-group";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UploadPlaceholder } from "@/components/ui/upload-placeholder";
import {
  addObjective,
  removeObjective,
  updateDraft,
  updateObjective,
} from "@/lib/pathway-draft-store";
import {
  ENGAGEMENT_CHOICES,
  MAX_DESCRIPTION_CHARS,
  MAX_DURATION_WEEKS,
  MIN_DURATION_WEEKS,
  PATHWAY_LEVEL_OPTIONS,
  type EngagementChoice,
  type PathwayLevel,
} from "@/lib/validation/pathway-options";

/**
 * Step 1, Details — Figma 12489:81764.
 *
 * Goes through `useStepGuard` like every other step even though nothing
 * precedes it, so the redirect-to-the-finished-pathway exit cannot be forgotten
 * here. Unlike the later steps it does not gate its render on the guard: it has
 * no precondition to fail, so there is nothing to hide while hydrating.
 *
 * Validation is the `detailsComplete` predicate, not zod — pulling the schema
 * in here would put 63 kB gzip of zod on this route (lesson 40). The server
 * re-validates properly when the wizard submits.
 */
export default function PathwayDetailsStep() {
  const { draft } = useStepGuard("details");
  const router = useRouter();

  const canAdvance = detailsComplete(draft);

  // Only once something has been typed: an untouched field should not already
  // be shouting. Without this the out-of-range case was invisible — Next just
  // greyed out, with nothing to say the number was the reason.
  const durationError =
    draft.durationWeeks.trim() !== "" && !durationWeeksValid(draft.durationWeeks)
      ? `Enter a whole number from ${MIN_DURATION_WEEKS} to ${MAX_DURATION_WEEKS}`
      : undefined;

  return (
    <WizardShell
      current="details"
      footer={
        <WizardFooter>
          <Button
            size="md"
            disabled={!canAdvance}
            onClick={() => router.push(stepHref("curriculum"))}
          >
            Next
            <ArrowRight />
          </Button>
        </WizardFooter>
      }
    >
      <WizardSection
        title="Add Pathway Information"
        description="Define the basic details of this pathway"
      >
        <div className="flex flex-col gap-4">
          <Input
            label="Title"
            placeholder="e.g. Mastering Bitcoin"
            value={draft.title}
            maxLength={80}
            onChange={(event) => updateDraft({ title: event.target.value })}
          />

          <Textarea
            label="Brief Description"
            // The comp reads "Write your announcement…", which is the Post
            // Notice modal's placeholder left behind on a pathway field.
            placeholder="Write a short description…"
            hint={`${MAX_DESCRIPTION_CHARS} characters max`}
            rows={3}
            maxLength={MAX_DESCRIPTION_CHARS}
            value={draft.description}
            onChange={(event) => updateDraft({ description: event.target.value })}
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Level"
              placeholder="Beginner"
              options={PATHWAY_LEVEL_OPTIONS}
              value={draft.level}
              onChange={(event) => updateDraft({ level: event.target.value as PathwayLevel })}
            />
            <Input
              label="Duration (weeks)"
              type="number"
              inputMode="numeric"
              min={MIN_DURATION_WEEKS}
              max={MAX_DURATION_WEEKS}
              placeholder="5"
              value={draft.durationWeeks}
              error={durationError}
              onChange={(event) => updateDraft({ durationWeeks: event.target.value })}
            />
          </div>

          <ChipGroup
            name="engagement"
            label="Engagement Mode"
            options={ENGAGEMENT_CHOICES}
            value={draft.engagement}
            onChange={(value) => updateDraft({ engagement: value as EngagementChoice })}
          />
        </div>
      </WizardSection>

      <WizardSection
        title="Learning Objectives"
        description="What will the students learn?"
        actions={
          <Button variant="secondary" size="sm" onClick={addObjective}>
            <Plus className="size-5" />
            Add more
          </Button>
        }
      >
        <ObjectiveList
          objectives={draft.objectives}
          onChange={updateObjective}
          onRemove={removeObjective}
        />
      </WizardSection>

      <WizardSection
        title="Upload Image"
        // The comp's sentence is cut off mid-clause ("…image that makes").
        description="Upload a thumbnail image for this pathway"
      >
        <UploadPlaceholder
          icon={UploadCloud}
          cta="Click to upload"
          hint="SVG, PNG, JPG or GIF (max. 800x400px)"
        />
      </WizardSection>
    </WizardShell>
  );
}
