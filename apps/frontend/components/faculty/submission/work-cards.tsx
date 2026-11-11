import { Github, Link01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { Markdown } from "@/lib/markdown";
import { dueLabel, isGithubUrl, isWebUrl } from "@/lib/submission-display";
import type { SubmissionDetail } from "@/lib/types/submissions";
import { cn } from "@/lib/utils";
import { SUBMISSION_TYPE_LABELS } from "@/lib/validation/submission-options";

/** The comp's link chip: a bordered pill holding a glyph and the link. */
const CHIP = cn(
  "flex min-w-0 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2",
  "text-sm text-gray-600",
);

/**
 * Review Submission's Assignment Prompt — Figma 13728:165786: what was asked,
 * the submission type and when it was due (the cohort's start plus the
 * assignment's offset, worked out by the API).
 */
export function AssignmentPromptCard({
  assignment,
}: {
  assignment: SubmissionDetail["assignment"];
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Assignment Prompt" divider />
      <Markdown text={assignment.prompt} className="flex flex-col gap-3" />
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Badge>{SUBMISSION_TYPE_LABELS[assignment.submissionType]}</Badge>
        <span>Due: {dueLabel(assignment.dueOn)}</span>
      </div>
    </Card>
  );
}

/**
 * Learner's Submission — Figma 13728:165786: the learner's answer and their
 * links. The body goes through `lib/markdown.tsx`, which returns React
 * elements from a closed grammar, so nothing the learner typed is ever
 * rendered as HTML. A link is clickable only when it is http(s) (`isWebUrl`);
 * anything else is shown as text. "Open in GitHub" opens the first GitHub link.
 *
 * Not built: Attached Files — submissions carry links only.
 */
export function LearnerSubmissionCard({ submission }: { submission: SubmissionDetail }) {
  const github = submission.links.find((link) => isGithubUrl(link.url));
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Learner’s Submission"
        actions={
          github ? (
            <ButtonLink
              href={github.url}
              target="_blank"
              rel="noopener noreferrer"
              variant="secondary"
              size="sm"
            >
              <Github className="size-5" />
              Open in GitHub
            </ButtonLink>
          ) : null
        }
        divider
      />
      <Markdown text={submission.body} className="flex flex-col gap-3" />
      {submission.links.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-gray-200 pt-4">
          <h3 className="text-sm font-medium text-gray-900">Links</h3>
          <ul className="flex flex-wrap gap-3">
            {submission.links.map((link, i) => (
              <li key={i} className={CHIP}>
                <Link01 className="shrink-0 text-gray-400" />
                {isWebUrl(link.url) ? (
                  <TextLink
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.url}
                    underline
                    className="truncate font-normal text-inherit hover:text-gray-900"
                  >
                    {link.label || link.url}
                  </TextLink>
                ) : (
                  <span className="truncate" title={link.url}>
                    {link.label || link.url}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
