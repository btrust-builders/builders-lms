"use client";

import { useState } from "react";
import { SearchLg, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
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
import { plural } from "@/lib/analytics-display";
import { setOpenToAll, setParticipants } from "@/lib/session-draft-store";

/** Rows shown before View all, as the comp draws ten. */
const FIRST_ROWS = 10;
const NO_GROUP = "none";

/**
 * Step 2, Participants — Figma 13728:176777 (open to all), 177133 (none
 * chosen) and 177489 (chosen).
 *
 * Open to everyone in the cohort is the default. Switched off, the faculty
 * member ticks learners of the cohort: a search, a Filter, a "N selected"
 * note, and a red note while nobody is chosen (Next stays disabled).
 *
 * Deviations: the session belongs to one cohort, so Figma's audience labels
 * (learners, faculty, mentors, moderators — 181675) do not apply; Filter
 * narrows by homegroup instead, and "Select all shown" ticks what the search
 * and filter show. No "notifications will be sent": there are none yet.
 */
export default function ScheduleParticipantsStep() {
  const { draft, ready } = useStepGuard("participants");
  const options = useSchedulingOptions(draft.cohort);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [all, setAll] = useState(false);

  if (!ready) return null;

  const chosen = new Set(draft.participants);
  const learners = options?.learners ?? [];
  const needle = query.trim().toLowerCase();
  const shown = learners.filter(
    (l) =>
      (needle === "" || l.name.toLowerCase().includes(needle)) &&
      (group === "" || (group === NO_GROUP ? l.groupId === null : l.groupId === group)),
  );
  const rows = all ? shown : shown.slice(0, FIRST_ROWS);
  const allShownChosen = shown.length > 0 && shown.every((l) => chosen.has(l.enrolmentId));

  const setChosen = (ids: Iterable<string>, on: boolean) => {
    const next = new Set(chosen);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    // In roster order, so the payload is stable.
    setParticipants(learners.map((l) => l.enrolmentId).filter((id) => next.has(id)));
  };

  return (
    <SessionWizardShell current="participants">
      <WizardSection
        title="Participants"
        description="Search and select the participants this session is for."
      >
        <Toggle
          bordered={false}
          label={`Open to everyone in ${draft.cohortTitle || "the cohort"}`}
          checked={draft.openToAll}
          onChange={setOpenToAll}
        />
        {!draft.openToAll && (
          <div className="flex flex-col gap-4 border-t border-gray-200 pt-4">
            <p className="text-sm font-semibold text-gray-700">Add participants</p>
            {options === null ? (
              <FormError error="The cohort's learners could not be loaded. Go back and try again." />
            ) : options === undefined ? (
              <p className="text-sm text-gray-500" role="status">
                Loading learners…
              </p>
            ) : learners.length === 0 ? (
              <EmptyState icon={Users01} message="No learners in this cohort yet" />
            ) : (
              <>
                <div className="flex gap-2">
                  <Input
                    aria-label="Search learners"
                    containerClassName="flex-1"
                    leadingIcon={<SearchLg className="size-5" />}
                    placeholder="Search learners by name"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                  <Select
                    aria-label="Filter by homegroup"
                    containerClassName="w-48 shrink-0"
                    options={[
                      { value: "", label: "All homegroups" },
                      ...(options.homegroups.map((h) => ({ value: h.id, label: h.name }))),
                      { value: NO_GROUP, label: "No homegroup" },
                    ]}
                    value={group}
                    onChange={(event) => setGroup(event.target.value)}
                  />
                </div>
                {chosen.size === 0 ? (
                  <Callout tone="error">No participants selected</Callout>
                ) : (
                  <Callout>{plural(chosen.size, "participant")} selected.</Callout>
                )}
                {shown.length === 0 ? (
                  <p className="text-sm text-gray-500">No learners match.</p>
                ) : (
                  <div className="flex flex-col">
                    <div className="border-b border-gray-200 pb-2">
                      <Checkbox
                        label={`Select all shown (${shown.length})`}
                        className="text-sm"
                        checked={allShownChosen}
                        onChange={(event) =>
                          setChosen(shown.map((l) => l.enrolmentId), event.target.checked)
                        }
                      />
                    </div>
                    <ul className="flex flex-col">
                      {rows.map((learner) => (
                        <li
                          key={learner.enrolmentId}
                          className="flex items-center justify-between gap-3 border-b border-gray-200 py-1.5"
                        >
                          <Checkbox
                            label={learner.name}
                            className="text-sm text-gray-700"
                            checked={chosen.has(learner.enrolmentId)}
                            onChange={(event) => setChosen([learner.enrolmentId], event.target.checked)}
                          />
                          {learner.groupName && <Badge tone="blue">{learner.groupName}</Badge>}
                        </li>
                      ))}
                    </ul>
                    {shown.length > FIRST_ROWS && (
                      <Button
                        variant="secondary"
                        size="sm"
                        className="mt-3"
                        onClick={() => setAll((open) => !open)}
                      >
                        {all ? "Show fewer" : `View all ${shown.length}`}
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </WizardSection>
    </SessionWizardShell>
  );
}
