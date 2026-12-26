"use client";

import { useEffect, useId, useState } from "react";
import { ModalShell } from "@/components/admin/modal-shell";
import { BreakoutTile } from "@/components/faculty/sessions/breakout-tile";
import { Shuffle01, Stars02, UserEdit } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Card, CardHeader } from "@/components/ui/card";
import { ChipGroup } from "@/components/ui/chip-group";
import { Dialog } from "@/components/ui/dialog";
import { FormError } from "@/components/ui/form-actions";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Toggle } from "@/components/ui/toggle";
import { WizardSection } from "@/components/ui/wizard/wizard-shell";
import { SessionWizardShell } from "@/components/faculty/sessions/wizard/session-wizard-shell";
import {
  useSchedulingOptions,
  useStepGuard,
} from "@/components/faculty/sessions/wizard/use-session-draft";
import { sessionAudience, wholeIn } from "@/components/faculty/sessions/wizard/wizard-steps";
import { plural } from "@/lib/analytics-display";
import { dealGroups, homegroupGroups, shuffleMembers } from "@/lib/breakouts";
import { updateDraft, updateRow, type DraftBreakout } from "@/lib/session-draft-store";
import {
  BREAKOUT_MODE_OPTIONS,
  MAX_SESSION_ITEMS,
  type BreakoutMode,
} from "@/lib/validation/live-session-options";
import type { SchedulingOptionsResponse } from "@builders-lms/api-types";

const GROUP_COUNT = { min: 1, max: MAX_SESSION_ITEMS } as const;

/**
 * Step 3, Breakout Groups — Figma 13728:178329 (off), 177846 (auto-generate)
 * and 181162 (use existing homegroups).
 *
 * Auto-generate deals the session's learners at random into N groups and the
 * cohort's faculty round-robin as facilitators; homegroups mode takes the
 * cohort's homegroups (their members among the session's learners). Shuffle
 * Members re-deals everyone across the same groups. Each group's pencil — or
 * "+ Assign facilitator" — chooses its facilitator.
 *
 * Deviations: the homegroups' Pathway / Cohort pickers are one disabled
 * Cohort — the session's own; moving single learners between groups is not
 * offered (the comp's pencil edits the facilitator only).
 */
export default function ScheduleBreakoutsStep() {
  const { draft, ready } = useStepGuard("breakouts");
  const options = useSchedulingOptions(draft.cohort);
  const [editing, setEditing] = useState<DraftBreakout | null>(null);

  const audience = sessionAudience(draft, options?.learners ?? []);
  const facultyIds = (options?.faculty ?? []).map((f) => f.userId);

  // Homegroups mode shows the homegroups as soon as they are known.
  const needHomegroups =
    ready && draft.breakoutsOn && draft.breakoutMode === "homegroups" && draft.breakouts.length === 0;
  useEffect(() => {
    if (needHomegroups && options) {
      updateDraft({ breakouts: homegroupGroups(options.homegroups, audience, facultyIds) });
    }
    // `audience` and `facultyIds` derive from `options` and the draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needHomegroups, options]);

  if (!ready) return null;

  const names = new Map((options?.learners ?? []).map((l) => [l.enrolmentId, l.name]));
  const facultyNames = new Map((options?.faculty ?? []).map((f) => [f.userId, f.name]));
  const grouped = new Set(draft.breakouts.flatMap((b) => b.members));
  const ungrouped = audience.filter((l) => !grouped.has(l.enrolmentId)).length;
  const countOk = wholeIn(draft.groupCount, GROUP_COUNT);

  return (
    <SessionWizardShell current="breakouts">
      <WizardSection title="Add Breakout Groups" description="Toggle on to add breakout groups for session">
        <Toggle
          bordered={false}
          label="Breakout groups for this session"
          checked={draft.breakoutsOn}
          onChange={(on) => updateDraft({ breakoutsOn: on, breakouts: on ? draft.breakouts : [] })}
        />
      </WizardSection>

      {draft.breakoutsOn && (
        <>
          <ChipGroup
            name="breakoutMode"
            label="How to make the groups"
            options={BREAKOUT_MODE_OPTIONS}
            value={draft.breakoutMode}
            onChange={(mode) => updateDraft({ breakoutMode: mode as BreakoutMode, breakouts: [] })}
          />
          {options === null && (
            <FormError error="The cohort's learners could not be loaded. Go back and try again." />
          )}

          {draft.breakoutMode === "auto" ? (
            <>
              <Callout>
                This randomly creates groups based on the number selected, names them, fills them
                with this session&apos;s learners, and assigns the cohort&apos;s faculty as
                facilitators.
              </Callout>
              <Input
                label="No. of groups"
                type="number"
                inputMode="numeric"
                min={GROUP_COUNT.min}
                max={GROUP_COUNT.max}
                value={draft.groupCount}
                error={countOk ? undefined : `Between ${GROUP_COUNT.min} and ${GROUP_COUNT.max}.`}
                onChange={(event) => updateDraft({ groupCount: event.target.value })}
              />
              <Button
                className="self-start"
                disabled={!countOk || !options}
                onClick={() =>
                  updateDraft({
                    breakouts: dealGroups(
                      audience.map((l) => l.enrolmentId),
                      Number(draft.groupCount),
                      facultyIds,
                    ),
                  })
                }
              >
                Generate
                <Stars02 className="size-5" />
              </Button>
            </>
          ) : (
            <>
              <Callout>This uses the cohort&apos;s current homegroups as breakout groups.</Callout>
              <Select
                label="Cohort"
                options={[{ value: draft.cohort, label: draft.cohortTitle }]}
                value={draft.cohort}
                disabled
              />
              {options && options.homegroups.length === 0 && (
                <Callout tone="error">This cohort has no homegroups yet. Auto-generate instead.</Callout>
              )}
            </>
          )}

          {draft.breakouts.length > 0 && (
            <Card className="flex flex-col gap-4 p-4">
              <CardHeader
                title="Group Preview"
                description="Use the pencil to choose a group's facilitator"
                actions={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => updateDraft({ breakouts: shuffleMembers(draft.breakouts) })}
                  >
                    <Shuffle01 className="size-5" />
                    Shuffle Members
                  </Button>
                }
                divider
              />
              {ungrouped > 0 && (
                <Callout>
                  {plural(ungrouped, "learner")} of this session {ungrouped === 1 ? "is" : "are"} in no
                  group.
                </Callout>
              )}
              <ul className="flex flex-col gap-3">
                {draft.breakouts.map((group) => (
                  <BreakoutTile
                    key={group.id}
                    name={group.name}
                    facilitator={group.facilitatorId ? (facultyNames.get(group.facilitatorId) ?? "—") : null}
                    members={group.members.map((id) => names.get(id) ?? "")}
                    onEdit={facultyIds.length > 0 ? () => setEditing(group) : "disabled"}
                  />
                ))}
              </ul>
            </Card>
          )}
        </>
      )}

      {editing && options && (
        <FacilitatorDialog
          group={editing}
          faculty={options.faculty}
          onClose={() => setEditing(null)}
        />
      )}
    </SessionWizardShell>
  );
}

/** The pencil's dialog: one group's facilitator, or none. */
function FacilitatorDialog({
  group,
  faculty,
  onClose,
}: {
  group: DraftBreakout;
  faculty: SchedulingOptionsResponse["faculty"];
  onClose: () => void;
}) {
  const titleId = useId();
  const [choice, setChoice] = useState(group.facilitatorId ?? "");
  return (
    <Dialog open onClose={onClose} labelledBy={titleId}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          updateRow("breakouts", group.id, { facilitatorId: choice === "" ? null : choice });
          onClose();
        }}
      >
        <ModalShell
          titleId={titleId}
          icon={UserEdit}
          title={`${group.name} facilitator`}
          description="Who leads this breakout group."
          submitLabel="Save"
          onCancel={onClose}
        >
          <Select
            label="Facilitator"
            options={[
              { value: "", label: "No facilitator" },
              ...faculty.map((f) => ({ value: f.userId, label: f.name })),
            ]}
            value={choice}
            onChange={(event) => setChoice(event.target.value)}
          />
        </ModalShell>
      </form>
    </Dialog>
  );
}
