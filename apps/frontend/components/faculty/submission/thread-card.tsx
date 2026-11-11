import { MessageTextSquare02 } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { relativeAge } from "@/lib/admin-display";
import type { SubmissionMessage } from "@/lib/types/submissions";
import { MESSAGE_AUTHOR_LABELS } from "@/lib/validation/submission-options";

/**
 * Feedback Thread — Figma 13728:165786: the messages on this submission,
 * oldest first, each with its author, a Faculty or Learner pill and its age.
 * Faculty messages come from Return Feedback; learner ones exist only in
 * seeded data until learners can reply.
 *
 * An author whose account is gone arrives with an empty name and is shown as
 * "Former faculty" / "Former learner". The body is plain text, line breaks
 * kept. Not built: a reply box — the comp draws none.
 */
export function ThreadCard({ messages }: { messages: SubmissionMessage[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Feedback Thread" divider />
      {messages.length === 0 ? (
        <EmptyState icon={MessageTextSquare02} message="No feedback on this submission yet." />
      ) : (
        <ol className="flex flex-col gap-4">
          {messages.map((message) => {
            const role = MESSAGE_AUTHOR_LABELS[message.authorRole];
            const author = message.authorName || `Former ${role.toLowerCase()}`;
            return (
              <li
                key={message.id}
                className="flex gap-3 rounded-xl border border-gray-200 p-4"
              >
                <Avatar name={author} className="size-10" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-gray-900">{author}</span>
                    <Badge>{role}</Badge>
                    <span className="ml-auto shrink-0 text-xs text-gray-500">
                      {relativeAge(message.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm whitespace-pre-line text-gray-600">{message.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
