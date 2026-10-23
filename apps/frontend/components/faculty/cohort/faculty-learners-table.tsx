"use client";

import { LearnerActionsMenu } from "@/components/admin/learner-actions-menu";
import { ReadOnlyLearnersTable } from "@/components/admin/learners-table";
import type { LearnerRow } from "@/lib/types/learners";

/**
 * The faculty roster table — Figma 13728:170923 (Roster tab) and 13728:147918
 * (My Students). The shared learners table without checkboxes, and the row
 * menu without its mutating items (Figma 13728:182795, less Suspend and
 * Delete: those are admin acts). A client adapter because `renderRowMenu` is a
 * function, which cannot cross from a server parent.
 */
export function FacultyLearnersTable({ learners }: { learners: LearnerRow[] }) {
  return (
    <ReadOnlyLearnersTable
      learners={learners}
      renderRowMenu={(learner) => <LearnerActionsMenu learner={learner} withSubmissions />}
    />
  );
}
