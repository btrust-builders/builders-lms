"use client";

import { removeCohortLearnerAction, suspendCohortLearnerAction } from "@/app/actions/cohorts";
import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { LearnersTable } from "@/components/admin/learners-table";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The cohort roster's table — Figma 12489:90473.
 *
 * An adapter over the shared `LearnersTable`, the twin of
 * `pathway/pathway-learners-table.tsx`: it binds the row kebab to this screen's
 * server actions and nothing else. The render prop is created here, in a client
 * component, because the card above it is a server one.
 */
export function CohortLearnersTable({
  learners,
  cohortId,
}: {
  learners: LearnerRow[];
  cohortId: string;
}) {
  return (
    <LearnersTable
      learners={learners}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          // These still write to fixtures, which cannot fail; the menu's
          // callbacks are typed for the pathway screen, where they are now
          // network calls.
          onSuspend={async () => {
            await suspendCohortLearnerAction(cohortId, learner.id);
            return null;
          }}
          onDelete={async () => {
            await removeCohortLearnerAction(cohortId, learner.id);
            return null;
          }}
        />
      )}
    />
  );
}
