"use client";

import { useActionState, useEffect, startTransition } from "react";
import { useRouter } from "next/navigation";
import { createPathway } from "@/app/actions/pathways";
import { PathwayCover } from "@/components/admin/pathway-cover";
import { PathwayLevelTag } from "@/components/admin/pathway-level";
import { useStepGuard } from "@/components/admin/pathway/use-pathway-draft";
import {
  WeekSummary,
  WizardFooter,
  WizardSection,
  WizardShell,
} from "@/components/admin/pathway/wizard-shell";
import { stepHref, stepOfPath } from "@/components/admin/pathway/wizard-steps";
import { weekLabel } from "@/lib/types/pathways";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-actions";
import { type PathwayDraft } from "@/lib/pathway-draft-store";
import type { PathwayLevel } from "@/lib/validation/pathway-options";

/** Strips the draft down to what `createPathwaySchema` expects. */
function payloadOf(draft: PathwayDraft) {
  return {
    title: draft.title,
    description: draft.description,
    level: draft.level,
    durationWeeks: draft.durationWeeks,
    engagement: draft.engagement,
    objectives: draft.objectives.map((o) => o.text),
    weeks: draft.weeks.map((week) => ({
      title: week.title,
      description: week.description,
      scheduled: week.scheduled,
      publishBy: week.publishBy,
      timezone: week.timezone,
      timezoneLabel: week.timezoneLabel,
      date: week.date,
      time: week.time,
      daysAfterEnrolment: week.daysAfterEnrolment,
      items: week.items.map((item) => ({ title: item.title, description: item.description })),
    })),
  };
}

/**
 * Step 4, Review & Publish — Figma 12489:83972.
 *
 * No `<form>`: the action takes the draft as a typed payload rather than
 * FormData, so there is nothing to serialise into inputs and nothing to parse
 * back out. See the JSDoc on `createPathway` for why.
 */
export default function PathwayReviewStep() {
  const { draft, ready } = useStepGuard("review");
  const router = useRouter();
  const [state, dispatch, pending] = useActionState(createPathway, null);

  /**
   * On success, go to the success screen and let it close the draft out. The
   * flag that redirects a later Back press deliberately is NOT set here: this
   * step's own guard watches it, so setting it here redirected to the new
   * pathway before the success screen could render.
   */
  useEffect(() => {
    if (state?.ok) {
      router.replace(`/admin/pathways/new/done?slug=${encodeURIComponent(state.slug)}`);
    }
  }, [state, router]);

  if (!ready) return null;

  const failed = state && !state.ok ? state : null;

  return (
    <WizardShell
      current="review"
      footer={
        <WizardFooter cancel>
          <Button
            size="md"
            loading={pending}
            onClick={() => startTransition(() => dispatch(payloadOf(draft)))}
          >
            Create Pathway
          </Button>
        </WizardFooter>
      }
    >
      <WizardSection
        title="Review & Publish"
        description="Review all details of the pathway before publishing."
      >
        {failed && (
          <div className="flex flex-col gap-3">
            <FormError error={failed.error} />
            <div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => router.push(stepHref(stepOfPath(failed.path)))}
              >
                Go back and fix it
              </Button>
            </div>
          </div>
        )}

        <Card className="flex gap-4 p-4">
          <PathwayCover title={draft.title} coverUrl={null} className="h-[120px] w-[136px]" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {draft.level && <PathwayLevelTag level={draft.level as PathwayLevel} />}
            <p className="text-base font-semibold text-gray-900">{draft.title}</p>
            <p className="text-sm text-gray-500">{draft.description}</p>
            <hr className="mt-auto border-gray-200" />
            <p className="text-sm text-gray-500">
              Duration: <span className="text-gray-900">{draft.durationWeeks} Weeks</span>
            </p>
          </div>
        </Card>

        <Card className="flex flex-col gap-4 p-4">
          <p className="text-base font-semibold text-gray-900">Learning Objectives</p>
          <ul className="flex flex-col">
            {draft.objectives
              .filter((o) => o.text.trim() !== "")
              .map((objective) => (
                <li
                  key={objective.id}
                  className="flex gap-3 border-b border-gray-200 py-3 last:border-0"
                >
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-secondary-500" />
                  <span className="text-sm text-gray-600">{objective.text}</span>
                </li>
              ))}
          </ul>
        </Card>

        <Card className="flex flex-col gap-4 p-4">
          <p className="text-base font-semibold text-gray-900">Curriculum &amp; Lectures</p>
          <ul className="flex flex-col gap-3">
            {draft.weeks.map((week, index) => (
              <li
                key={week.id}
                className="flex items-center gap-3 rounded-lg border border-gray-200 p-3"
              >
                <WeekSummary
                  label={weekLabel(index)}
                  title={week.title}
                  count={week.items.length}
                  titleClassName="text-sm"
                />
              </li>
            ))}
          </ul>
        </Card>
      </WizardSection>
    </WizardShell>
  );
}
