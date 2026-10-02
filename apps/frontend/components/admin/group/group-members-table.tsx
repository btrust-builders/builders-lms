"use client";

import { removeGroupMemberAction } from "@/app/actions/groups";
import { suspendLearnerAction } from "@/app/actions/pathways";
import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { LearnersTable } from "@/components/admin/learners-table";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The group roster's table — Figma 12489:91120.
 *
 * An adapter over the shared `LearnersTable`, the third of its kind after the
 * pathway and cohort ones. The render prop has to be created here, in a client
 * component, because the card above it is a server one.
 *
 * TWO SEMANTICS WORTH KNOWING, both deliberate:
 *
 * "Remove from group" takes the learner out of THIS GROUP only. They stay
 * enrolled in the cohort, ungrouped.
 *
 * "Suspend user" is global, and correctly so: a member IS a pathway
 * enrolment, so there is one person and one status — which is why it is the
 * pathway roster's own `suspendLearnerAction`, revalidating every roster.
 */
export function GroupMembersTable({
  members,
  groupSlug,
  pathwaySlug,
}: {
  members: LearnerRow[];
  groupSlug: string;
  /** For suspend, which goes through the pathway's enrolment endpoint. */
  pathwaySlug: string;
}) {
  return (
    <LearnersTable
      learners={members}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          removeLabel="Remove from group"
          onSuspend={() => suspendLearnerAction(pathwaySlug, learner.id)}
          onDelete={() => removeGroupMemberAction(groupSlug, learner.id)}
        />
      )}
    />
  );
}
