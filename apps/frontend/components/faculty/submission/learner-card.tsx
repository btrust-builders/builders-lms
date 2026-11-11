import { Github, MessageTextSquare02 } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { githubUrl } from "@/lib/admin-display";
import { facultyGroupHref } from "@/lib/group-display";
import { facultyStudentHref } from "@/lib/learner-display";
import { submittedAtLabel } from "@/lib/submission-display";
import { cn } from "@/lib/utils";
import type { SubmissionDetail } from "@/lib/types/submissions";
import { SUBMISSION_STATUS, SUBMISSION_TYPE_LABELS } from "@/lib/validation/submission-options";

/** `TextLink`'s hover and focus on a link that keeps its line's colour and weight. */
const PLAIN = "font-normal text-inherit";

/** One fact in the strip. Only the assignment's title may shrink (and truncate). */
function Meta({
  label,
  children,
  shrink = false,
}: {
  label: string;
  children: React.ReactNode;
  shrink?: boolean;
}) {
  return (
    <div className={cn("flex flex-col gap-1", shrink ? "min-w-0" : "shrink-0")}>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="text-sm font-medium whitespace-nowrap text-gray-900">{children}</dd>
    </div>
  );
}

/**
 * Review Submission's learner card — Figma 13728:165786: who submitted, from
 * which pathway, cohort and homegroup, over the submission's facts.
 *
 * The name opens the learner's Student profile and the homegroup its group
 * page. GitHub links out when the learner gave a handle and is drawn disabled
 * otherwise; Message is drawn disabled — there is no messaging yet. The avatar
 * is initials (avatar.tsx), not the comp's photograph.
 */
export function SubmissionLearnerCard({ submission }: { submission: SubmissionDetail }) {
  const { learner, cohort, homegroup, assignment } = submission;
  const status = SUBMISSION_STATUS[submission.status];
  return (
    <Card className="flex flex-col gap-6 p-6">
      <div className="flex items-center gap-4">
        <Avatar name={learner.name} className="size-12" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <TextLink
            href={facultyStudentHref(learner.id)}
            className="truncate text-lg font-semibold text-gray-900"
          >
            {learner.name}
          </TextLink>
          <p className="truncate text-sm text-gray-500">
            {submission.pathwayTitle} •{" "}
            <TextLink
              href={`/dashboard/cohorts/${encodeURIComponent(cohort.slug)}`}
              className={PLAIN}
            >
              {cohort.title}
            </TextLink>
            {homegroup ? (
              <>
                {" • "}
                <TextLink href={facultyGroupHref(homegroup.slug)} className={PLAIN}>
                  {homegroup.name}
                </TextLink>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {learner.githubHandle ? (
            <ButtonLink
              href={githubUrl(learner.githubHandle)}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="icon"
              aria-label={`${learner.name} on GitHub`}
            >
              <Github className="size-5" />
            </ButtonLink>
          ) : (
            <Button variant="secondary" size="icon" disabled aria-label="No GitHub handle">
              <Github className="size-5" />
            </Button>
          )}
          <Button size="sm" disabled>
            <MessageTextSquare02 />
            Message
          </Button>
        </div>
      </div>

      <dl className="flex items-start justify-between gap-6 border-t border-gray-200 pt-6">
        <Meta label="Assignment" shrink>
          <span className="block truncate" title={assignment.title}>
            {assignment.title}
          </span>
        </Meta>
        <Meta label="Week">Week {assignment.weekNumber}</Meta>
        <Meta label="Submitted">{submittedAtLabel(submission.submittedAt)}</Meta>
        <Meta label="Attempt">
          {submission.attempt} of {assignment.maxAttempts}
        </Meta>
        <Meta label="Type">{SUBMISSION_TYPE_LABELS[assignment.submissionType]}</Meta>
        <Meta label="Status">
          <Badge tone={status.tone}>{status.label}</Badge>
        </Meta>
      </dl>
    </Card>
  );
}
