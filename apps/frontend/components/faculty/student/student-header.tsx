import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LearnerRow } from "@/lib/types/learners";
import { LEARNER_STATUS } from "@/lib/validation/learner-options";

/**
 * The Student profile's header — Figma 13728:181731: the learner's name,
 * status and email, with the page's actions.
 *
 * Deviations: no cover banner and no photograph — neither is stored, so the
 * avatar is the house initials (avatar.tsx) at the comp's prominence, beside
 * the name rather than over a banner. Send message and Manage Student are
 * drawn disabled: there is no messaging, and managing a learner is an admin
 * act. The kebab is left out: its items (GitHub, Discord) are the Profile
 * panel's Socials rows.
 */
export function StudentHeader({ learner }: { learner: LearnerRow }) {
  const status = LEARNER_STATUS[learner.status];
  return (
    <div className="flex items-center gap-6 border-b border-gray-200 pb-6">
      <Avatar name={learner.name} className="size-20 text-2xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-3">
          <h1 className="truncate font-display text-display-xs font-semibold text-gray-900">
            {learner.name}
          </h1>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>
        <p className="truncate text-sm text-gray-600">{learner.email}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Button variant="secondary" size="sm" disabled>
          Send message
        </Button>
        <Button size="sm" disabled>
          Manage Student
        </Button>
      </div>
    </div>
  );
}
