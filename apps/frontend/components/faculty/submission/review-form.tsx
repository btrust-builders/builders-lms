"use client";

import { startTransition, useActionState, useState } from "react";
import { reviewSubmission } from "@/app/actions/faculty";
import { Check, Lock01, RefreshCw01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form-actions";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/types/action-state";
import { cn } from "@/lib/utils";
import {
  CRITERION_SCORES,
  MAX_CRITERION_SCORE,
  REVIEW_DECISIONS,
} from "@/lib/validation/submission-options";
import type { ReviewDecision, SubmissionCriterionResponse } from "@builders-lms/api-types";

const PENDING_LABEL: Record<ReviewDecision, string> = {
  complete: "Sending…",
  resubmit: "Requesting…",
  lock: "Locking…",
};

const asDecision = (value: unknown) =>
  REVIEW_DECISIONS.find((decision) => decision === value) ?? null;

/**
 * Rubric and Return Feedback — Figma 13728:165786's right column, one form
 * over two cards. Real: each button saves the scores chosen, sets the status
 * and posts the feedback to the thread (`reviewSubmission`).
 *
 * Each criterion is a native radio group drawn as the comp's 1–5 segments,
 * filled up to the score, with the total out of `criteria × 5` beside it —
 * so the keyboard, the accessible name and the form data come from the
 * platform, not from a hand-rolled widget.
 *
 * Submitted from `onSubmit` inside a transition rather than as `<form action>`:
 * React resets a form-action form when it settles, which would leave these
 * controlled radios' DOM `checked` out of step with their state (lesson 55)
 * and the next submit sending no scores. Scores and feedback therefore survive
 * a rejected submit as typed; feedback is cleared only on success. The
 * decision is the clicked button's `name="decision"`, read off the submitter,
 * which is also how each button knows to show its own pending label.
 *
 * `blockedReason` is set once the submission is no longer pending: the form is
 * drawn read-only with the saved scores (`criteria[].score`, from the server,
 * so the re-render after a successful review shows what was stored, not what
 * this component remembers). "Request resubmission" is disabled once
 * `attempt` reaches `maxAttempts` — the API's rule (`validate_review`).
 */
export function ReviewForm({
  submissionId,
  learnerFirstName,
  criteria,
  attempt,
  maxAttempts,
  blockedReason,
}: {
  submissionId: string;
  learnerFirstName: string;
  criteria: SubmissionCriterionResponse[];
  attempt: number;
  maxAttempts: number;
  blockedReason: string | null;
}) {
  const readOnly = blockedReason !== null;
  const canResubmit = attempt < maxAttempts;
  const [chosen, setChosen] = useState<Record<string, number>>(() =>
    Object.fromEntries(criteria.flatMap((c) => (c.score === null ? [] : [[c.id, c.score]]))),
  );
  const [feedback, setFeedback] = useState("");
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    async (prev, formData) => {
      const next = await reviewSubmission(submissionId, prev, formData);
      if (!next) setFeedback("");
      return next;
    },
    null,
  );

  const scoreOf = (c: SubmissionCriterionResponse) => (readOnly ? c.score : chosen[c.id]) ?? null;
  const scored = criteria.map(scoreOf).filter((s): s is number => s !== null);
  const total = scored.length > 0 ? String(scored.reduce((a, b) => a + b, 0)) : "—";
  const disabled = readOnly || pending;
  const pendingLabel = (d: ReviewDecision, idle: string) =>
    pending && decision === d ? PENDING_LABEL[d] : idle;

  return (
    <form
      className="flex flex-col gap-6"
      aria-label="Grade submission"
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        const formData = new FormData(event.currentTarget, submitter);
        setDecision(asDecision(formData.get("decision")));
        startTransition(() => formAction(formData));
      }}
    >
      <Card className="flex flex-col gap-4 p-6">
        <CardHeader title="Rubric" divider />
        {criteria.map((criterion) => {
          const value = scoreOf(criterion);
          return (
            <fieldset key={criterion.id} className="min-w-0" disabled={disabled}>
              {/* The legend is the group's name, so it must be the fieldset's
                  first child; the score beside it is hidden from that name. */}
              <legend className="mb-2 flex w-full items-center justify-between text-sm text-gray-600">
                {criterion.label}
                <span aria-hidden="true">
                  {value ?? "–"}/{MAX_CRITERION_SCORE}
                </span>
              </legend>
              <input type="hidden" name="criterion" value={criterion.id} />
              <div className="grid grid-cols-5 gap-1">
                {CRITERION_SCORES.map((n) => (
                  <label key={n} className="relative">
                    <input
                      type="radio"
                      name={`score-${criterion.id}`}
                      value={n}
                      checked={value === n}
                      onChange={() => setChosen((prev) => ({ ...prev, [criterion.id]: n }))}
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        "flex h-9 items-center justify-center rounded-md border text-sm",
                        "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2",
                        "peer-focus-visible:outline-secondary-500",
                        value !== null && n <= value
                          ? "border-secondary-500 bg-white text-secondary-500"
                          : "border-gray-100 bg-gray-50 text-gray-500",
                        disabled ? "cursor-default" : "cursor-pointer hover:border-secondary-400",
                      )}
                    >
                      {n}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
        <FormError error={state?.fieldErrors?.scores?.[0]} className="text-xs" />
        <div className="flex items-center justify-between border-y border-gray-200 py-4">
          <span className="text-sm text-gray-600">Total Score</span>
          <span className="text-xl font-semibold text-gray-900">
            {total}/{criteria.length * MAX_CRITERION_SCORE}
          </span>
        </div>
      </Card>

      <Card className="flex flex-col gap-4 p-6">
        <CardHeader title="Return Feedback" divider />
        <Textarea
          name="feedback"
          aria-label="Feedback for the learner"
          placeholder={`Write a detailed feedback for ${learnerFirstName}`}
          rows={4}
          value={feedback}
          onChange={(event) => setFeedback(event.target.value)}
          disabled={disabled}
          error={state?.fieldErrors?.feedback?.[0]}
          className="text-sm"
        />
        <div className="flex flex-col gap-3">
          <Button type="submit" name="decision" value="complete" size="sm" disabled={disabled}>
            <Check className="size-5" />
            {pendingLabel("complete", "Mark complete & send")}
          </Button>
          {/* The comp's two buttons fill its 312px column exactly; 8px gaps and
              14px insets keep them inside the card's 310 without wrapping. */}
          <div className="flex gap-2">
            <Button
              type="submit"
              name="decision"
              value="resubmit"
              variant="secondary"
              size="sm"
              disabled={disabled || !canResubmit}
              className="flex-1 px-3.5"
            >
              <RefreshCw01 />
              {pendingLabel("resubmit", "Request resubmission")}
            </Button>
            <Button
              type="submit"
              name="decision"
              value="lock"
              variant="secondary"
              size="sm"
              disabled={disabled}
              className="px-3.5"
            >
              <Lock01 className="size-5" />
              {pendingLabel("lock", "Lock")}
            </Button>
          </div>
          {readOnly ? (
            <p className="text-xs text-gray-500">{blockedReason}</p>
          ) : (
            <>
              {canResubmit ? null : (
                <p className="text-xs text-gray-500">
                  Attempt {attempt} of {maxAttempts}: no resubmission left.
                </p>
              )}
              {/* A field's own error is shown against it; only the rest land here. */}
              <FormError error={state?.fieldErrors ? null : state?.error} className="text-xs" />
            </>
          )}
        </div>
      </Card>
    </form>
  );
}
