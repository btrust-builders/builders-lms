"use client";

import { startTransition, useActionState, useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { scheduleSession, type ScheduleSessionState } from "@/app/actions/faculty";
import { ModalShell } from "@/components/admin/modal-shell";
import { AgendaCard } from "@/components/faculty/sessions/agenda-card";
import { BreakoutTile } from "@/components/faculty/sessions/breakout-tile";
import { ChecklistCard } from "@/components/faculty/sessions/checklist-card";
import { ResourcesCard } from "@/components/faculty/sessions/resources-card";
import { ArrowRight, Edit02, Users01, VideoRecorder } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FormError } from "@/components/ui/form-actions";
import { WizardSection } from "@/components/ui/wizard/wizard-shell";
import { SessionWizardShell } from "@/components/faculty/sessions/wizard/session-wizard-shell";
import {
  useSchedulingOptions,
  useStepGuard,
} from "@/components/faculty/sessions/wizard/use-session-draft";
import {
  SESSION_WIZARD_BASE,
  sessionAudience,
  stepHref,
  stepOfPath,
  type SessionStepKey,
} from "@/components/faculty/sessions/wizard/wizard-steps";
import {
  capacityLabel,
  linkTitle,
  locationLabel,
  sessionFullDateLabel,
  sessionTimeLabel,
} from "@/lib/live-session-display";
import { zonedInstant } from "@/lib/date";
import { markPublished, type SessionDraft } from "@/lib/session-draft-store";

/** Audience rows shown before View all, as the comp's Attendance card draws four. */
const FIRST_ROWS = 5;

/**
 * The draft as `scheduleSessionSchema` expects it: numbers as numbers, blank
 * link rows dropped, breakouts and resources only when switched on. The store
 * keeps breakout members among the session's learners, so they go as they are.
 */
function payloadOf(draft: SessionDraft) {
  return {
    submissionKey: draft.submissionKey,
    cohort: draft.cohort,
    title: draft.title,
    date: draft.date,
    startTime: draft.startTime,
    endTime: draft.endTime,
    timezone: draft.timezone,
    location: draft.location,
    capacity: draft.capacity.trim() === "" ? null : Number(draft.capacity),
    description: draft.description,
    agenda: draft.agenda.map((item) => ({ title: item.title, minutes: Number(item.minutes) })),
    checklist: draft.checklist.map((item) => item.label),
    openToAll: draft.openToAll,
    participants: draft.openToAll ? [] : draft.participants,
    breakouts: draft.breakoutsOn
      ? draft.breakouts.map(({ name, homegroupId, facilitatorId, members }) => ({
          name,
          homegroupId,
          facilitatorId,
          members,
        }))
      : [],
    // Each link as the browser parses it ("HTTPS://x" → "https://x/"), the
    // form the API's stricter check expects.
    resources: draft.resourcesOn
      ? draft.links
          .filter((link) => link.url.trim() !== "")
          .map((link) => new URL(link.url.trim()).href)
          .map((url) => ({ title: linkTitle(url), url }))
      : [],
  };
}

/**
 * Step 5, Review and Publish — Figma 13728:178812, then the confirm dialog
 * (179887). Everything the wizard set up, rendered from the very payload that
 * is sent, each card with a pencil back to its step; Save & Publish asks
 * first, then sends it (`scheduleSession`) and moves on to the success screen.
 *
 * Deviations: the comp's Attendance card lists the session's learners (there
 * is no register before it starts); the confirm copy drops "notifications will
 * be sent" — there are none yet.
 */
export default function ScheduleReviewStep() {
  const { draft, ready } = useStepGuard("review");
  const options = useSchedulingOptions(draft.cohort);
  const router = useRouter();
  const [state, dispatch, pending] = useActionState<ScheduleSessionState, ReturnType<typeof payloadOf>>(
    scheduleSession,
    null,
  );
  const [confirming, setConfirming] = useState(false);
  const [allRows, setAllRows] = useState(false);
  const titleId = useId();

  // On success, note which session this draft made — the success screen
  // closes the draft only for its own receipt — and go there.
  useEffect(() => {
    if (!state?.ok) return;
    markPublished(state.id);
    router.replace(`${SESSION_WIZARD_BASE}/done?id=${encodeURIComponent(state.id)}`);
  }, [state, router]);

  if (!ready) return null;

  const payload = payloadOf(draft);
  const failed = state && !state.ok ? state : null;
  const audience = sessionAudience(draft, options?.learners ?? []);
  const names = new Map((options?.learners ?? []).map((l) => [l.enrolmentId, l.name]));
  const faculty = new Map((options?.faculty ?? []).map((f) => [f.userId, f.name]));
  const rows = allRows ? audience : audience.slice(0, FIRST_ROWS);

  return (
    <SessionWizardShell
      current="review"
      busy={pending}
      publish={
        // Not again once it has worked: the move to the success screen follows
        // in an effect, and a second publish would schedule a duplicate.
        <Button size="md" loading={pending} disabled={state?.ok} onClick={() => setConfirming(true)}>
          Save &amp; Publish
          <ArrowRight className="size-5" />
        </Button>
      }
    >
      <WizardSection title="Review and Publish">
        {failed && (
          <div className="flex flex-col items-start gap-2">
            <FormError error={failed.error} />
            {failed.path.length > 0 && (
              <ButtonLink variant="secondary" size="sm" href={stepHref(stepOfPath(failed.path))}>
                Go back and fix it
              </ButtonLink>
            )}
          </div>
        )}
      </WizardSection>

      <div className="grid grid-cols-2 items-start gap-4">
        <Card className="flex flex-col gap-4 p-6">
          <CardHeader title="Session Details" actions={<EditLink step="details" what="session details" />} divider />
          <dl className="flex flex-col gap-2 text-sm">
            {(
              [
                ["Cohort", draft.cohortTitle],
                ["Date", sessionFullDateLabel(payload.date)],
                [
                  "Time",
                  sessionTimeLabel({
                    ...payload,
                    startsAt: zonedInstant(payload.date, payload.startTime, payload.timezone),
                  }),
                ],
                ["Location", payload.location.trim() ? locationLabel(payload.location.trim()) : "—"],
                ["Created by", "You"],
                ["Capacity", capacityLabel(payload.capacity)],
              ] as const
            ).map(([term, value]) => (
              <div key={term} className="flex items-center justify-between gap-4">
                <dt className="text-gray-500">{term}</dt>
                <dd className="min-w-0 truncate text-right text-gray-900">{value}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <ChecklistCard
          title="After the session"
          items={payload.checklist.map((label) => ({ label, doneAt: null }))}
          emptyMessage="Nothing to follow up"
          actions={<EditLink step="details" what="the checklist" />}
        />
      </div>

      <AgendaCard agenda={payload.agenda} actions={<EditLink step="details" what="the agenda" />} />

      <Card className="flex flex-col gap-4 p-6">
        <CardHeader
          title="Attendance"
          badge={<Badge>{options ? audience.length : "…"}</Badge>}
          description={draft.openToAll ? `Everyone in ${draft.cohortTitle}` : "The learners chosen"}
          actions={<EditLink step="participants" what="participants" />}
          divider
        />
        {options === null ? (
          <FormError error="The cohort's learners could not be loaded." />
        ) : audience.length === 0 ? (
          <EmptyState icon={Users01} message={options ? "No learners in this cohort yet" : "Loading…"} />
        ) : (
          <>
            <ul className="flex flex-col">
              {rows.map((learner) => (
                <li
                  key={learner.enrolmentId}
                  className="grid grid-cols-[1fr_10rem_8rem] items-center gap-3 border-b border-gray-200 py-2 text-sm last:border-b-0"
                >
                  <span className="truncate text-gray-900">{learner.name}</span>
                  <span className="truncate text-gray-500">{learner.groupName ?? "—"}</span>
                  <Badge tone="blue">{draft.cohortTitle}</Badge>
                </li>
              ))}
            </ul>
            {audience.length > FIRST_ROWS && (
              <Button variant="link" size="inline" className="self-start" onClick={() => setAllRows((v) => !v)}>
                {allRows ? "Show fewer" : `View all ${audience.length}`}
              </Button>
            )}
          </>
        )}
      </Card>

      {draft.breakoutsOn && (
        <Card className="flex flex-col gap-4 p-6">
          <CardHeader title="Group Preview" actions={<EditLink step="breakouts" what="breakout groups" />} divider />
          <ul className="grid grid-cols-3 gap-4">
            {payload.breakouts.map((group) => (
              <BreakoutTile
                key={group.name}
                name={group.name}
                facilitator={group.facilitatorId ? (faculty.get(group.facilitatorId) ?? "—") : null}
                members={group.members.map((id) => names.get(id) ?? "")}
              />
            ))}
          </ul>
        </Card>
      )}

      <ResourcesCard resources={payload.resources} actions={<EditLink step="resources" what="resources" />} />

      {confirming && (
        <Dialog open onClose={() => setConfirming(false)} labelledBy={titleId}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setConfirming(false);
              startTransition(() => dispatch(payload));
            }}
          >
            <ModalShell
              titleId={titleId}
              icon={VideoRecorder}
              title="Save and Publish Live Session"
              description="Select confirm to create the live session."
              submitLabel="Confirm"
              onCancel={() => setConfirming(false)}
            />
          </form>
        </Dialog>
      )}
    </SessionWizardShell>
  );
}

/** A card's pencil, back to the step that owns it. */
function EditLink({ step, what }: { step: SessionStepKey; what: string }) {
  return (
    <ButtonLink variant="ghost" size="icon-sm" href={stepHref(step)} aria-label={`Edit ${what}`}>
      <Edit02 className="size-4" />
    </ButtonLink>
  );
}
