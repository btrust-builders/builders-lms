"use client";

import { useActionState, useEffect, startTransition } from "react";
import { useRouter } from "next/navigation";
import { createPathway, uploadPathwayCover, type CreatePathwayState } from "@/app/actions/pathways";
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
import { getCover, useCoverFile, type PathwayDraft } from "@/lib/pathway-draft-store";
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

/** `createPathway`'s result, plus whether the cover that followed it failed. */
type SubmitState =
  | Exclude<CreatePathwayState, { ok: true }>
  | { ok: true; slug: string; coverFailed: boolean };

/**
 * Create the pathway, then send its cover, as one pending state — the button
 * stays busy until both are done, so nobody leaves mid-upload.
 *
 * The cover is best-effort, like the weeks `createPathway` saves: the pathway
 * exists by now, so a failed upload (or a rejected action, such as a body over
 * the action limit) is reported on the success screen rather than here, where
 * a retry of Create would make a duplicate. Read from the store when the
 * submission STARTS, before anything is awaited: Cancel stays enabled while
 * this runs and clears the store, and a cover read afterwards would be
 * silently skipped.
 */
async function submit(
  prev: SubmitState,
  payload: ReturnType<typeof payloadOf>,
): Promise<SubmitState> {
  const cover = getCover();
  const created = await createPathway(prev, payload);
  if (!created?.ok) return created;
  if (!cover) return { ...created, coverFailed: false };

  const form = new FormData();
  form.set("file", cover.file);
  // Anything but a clean `null` — an error state or a throw — is a failure.
  const coverFailed = await uploadPathwayCover(created.slug, form).then(
    (result) => result !== null,
    () => true,
  );
  return { ...created, coverFailed };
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
  const cover = useCoverFile();
  const [state, dispatch, pending] = useActionState(submit, null);

  /**
   * On success, go to the success screen and let it close the draft out. The
   * flag that redirects a later Back press deliberately is NOT set here: this
   * step's own guard watches it, so setting it here redirected to the new
   * pathway before the success screen could render.
   */
  useEffect(() => {
    if (state?.ok) {
      const coverParam = state.coverFailed ? "&cover=failed" : "";
      router.replace(
        `/admin/pathways/new/done?slug=${encodeURIComponent(state.slug)}${coverParam}`,
      );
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
            // Held after success too: until the redirect lands, a second click
            // would create a second pathway (and give it the cover).
            loading={pending || state?.ok === true}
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
          <PathwayCover
            title={draft.title}
            coverUrl={cover?.previewUrl}
            className="h-[120px] w-[136px]"
          />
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
