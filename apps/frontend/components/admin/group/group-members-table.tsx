"use client";

import { removeGroupMemberAction, suspendGroupMemberAction } from "@/app/actions/groups";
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
 * "Delete user" removes the learner FROM THIS GROUP. They stay enrolled in the
 * cohort, ungrouped. The shared menu is not forked to relabel it — reusing it
 * is the whole point, and a destructive-sounding label doing a milder thing is
 * the safe direction of the two. The copy is raised with the designer.
 *
 * "Suspend user" is global, and correctly so: these rows *are* the cohort's
 * roster objects, so there is one person and one status. That is why the action
 * revalidates the cohort detail too.
 */
export function GroupMembersTable({
  members,
  groupId,
}: {
  members: LearnerRow[];
  groupId: string;
}) {
  return (
    <LearnersTable
      learners={members}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          // These still write to fixtures, which cannot fail; the menu's
          // callbacks are typed for the pathway screen, where they are now
          // network calls.
          onSuspend={async () => {
            await suspendGroupMemberAction(groupId, learner.id);
            return null;
          }}
          onDelete={async () => {
            await removeGroupMemberAction(groupId, learner.id);
            return null;
          }}
        />
      )}
    />
  );
}
