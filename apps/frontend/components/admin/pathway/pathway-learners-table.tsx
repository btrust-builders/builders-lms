"use client";

import { deleteLearnerAction, suspendLearnerAction } from "@/app/actions/pathways";
import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { LearnersTable } from "@/components/admin/learners-table";
import type { PathwayLearner } from "@/lib/types/pathways";

/**
 * The pathway Learners tab's table — Figma 12489:90216.
 *
 * An adapter over the shared `LearnersTable`: it binds the row kebab to this
 * screen's server actions and nothing else. Its path, export name and props are
 * deliberately unchanged from when the table lived here, so `learners-tab.tsx`
 * did not move.
 *
 * The render prop is created here, in a client component, which is the point —
 * a function cannot be handed to a client component from a server one, and
 * `learners-tab.tsx` is a server component.
 */
export function PathwayLearnersTable({
  learners,
  pathwayId,
}: {
  learners: PathwayLearner[];
  pathwayId: string;
}) {
  return (
    <LearnersTable
      learners={learners}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          onSuspend={() => suspendLearnerAction(pathwayId, learner.id)}
          onDelete={() => deleteLearnerAction(pathwayId, learner.id)}
        />
      )}
    />
  );
}
