"use client";

import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { ReadOnlyLearnersTable } from "@/components/admin/learners-table";
import { facultyStudentHref } from "@/lib/learner-display";
import { learnerSubmissionsHref } from "@/lib/submission-display";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The faculty roster table — Figma 13728:170923 (Roster tab), 13728:147918
 * (My Students) and the Student profile's homegroup (13728:182103, `compact`).
 * The shared learners table without checkboxes, and the row menu without its
 * mutating items (Figma 13728:182795, less Suspend and Delete: those are admin
 * acts), whose View profile opens the Student profile and View submissions the
 * learner's Submission Queue. A client adapter because `renderRowMenu` is a
 * function, which cannot cross from a server parent.
 */
export function FacultyLearnersTable({
  learners,
  compact = false,
}: {
  learners: LearnerRow[];
  compact?: boolean;
}) {
  return (
    <ReadOnlyLearnersTable
      learners={learners}
      compact={compact}
      renderRowMenu={(learner) => (
        <LearnerActionsMenu
          learner={learner}
          profileHref={facultyStudentHref(learner.id)}
          submissionsHref={learnerSubmissionsHref(learner.id)}
        />
      )}
    />
  );
}
