"use client";

import { removeCohortLearnersAction } from "@/app/actions/cohorts";
import { suspendLearnerAction } from "@/app/actions/pathways";
import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { LearnersTable } from "@/components/admin/learners-table";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The cohort roster's table — Figma 12489:90473.
 *
 * An adapter over the shared `LearnersTable`, the twin of
 * `pathway/pathway-learners-table.tsx`. Suspend goes through the PATHWAY's
 * enrolment endpoint — a cohort learner is a pathway enrolment — which is why
 * this needs `pathwaySlug` as well as the cohort's.
 */
export function CohortLearnersTable({
  learners,
  cohortSlug,
  pathwaySlug,
}: {
  learners: LearnerRow[];
  cohortSlug: string;
  pathwaySlug: string;
}) {
  return (
    <LearnersTable
      learners={learners}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          removeLabel="Remove from cohort"
          onSuspend={() => suspendLearnerAction(pathwaySlug, learner.id)}
          onDelete={() => removeCohortLearnersAction(cohortSlug, [learner.id])}
        />
      )}
    />
  );
}
