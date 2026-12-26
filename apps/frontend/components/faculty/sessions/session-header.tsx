import { SessionMeta, StartSessionLink } from "@/components/faculty/sessions/session-parts";
import { Edit03 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { joinUrl, sessionStatusPill } from "@/lib/live-session-display";
import type { LiveSession } from "@/lib/types/live-sessions";

/**
 * Live Session Details' heading — Figma 13728:166643: the title, when, how
 * many learners, how soon ("Starts in 2 days", "Live now", "Ended"), Edit
 * session (drawn disabled: the Schedule wizard is the next slice) and Start
 * session when `joinUrl` allows it.
 */
export function SessionHeader({ session, now }: { session: LiveSession; now: Date }) {
  const pill = sessionStatusPill(session, now);
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-display-xs font-semibold text-gray-900">
          {session.title}
        </h1>
        <div className="flex items-center gap-4 text-xs text-gray-500">
          <SessionMeta session={session} spelled />
          <span>{session.cohort.title}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge tone={pill.tone}>{pill.label}</Badge>
        <Button variant="secondary" size="sm" disabled>
          <Edit03 className="size-5" />
          Edit session
        </Button>
        <StartSessionLink url={joinUrl(session, now)} title={session.title} variant="primary" />
      </div>
    </div>
  );
}
