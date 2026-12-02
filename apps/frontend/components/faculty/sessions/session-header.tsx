import { StartSessionLink } from "@/components/faculty/sessions/session-parts";
import { CalendarMini, Edit03, Users01, VideoRecorder } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { plural } from "@/lib/analytics-display";
import { joinUrl, sessionStatusPill, sessionWhenLabel } from "@/lib/live-session-display";
import type { LiveSession } from "@/lib/types/live-sessions";

/**
 * Live Session Details' heading — Figma 13728:166643: the title, when, how
 * many learners, how soon ("Starts in 2 days", "Live now", "Ended"), Edit
 * session (drawn disabled: the Schedule wizard is the next slice) and Start
 * session when `joinUrl` allows it.
 */
export function SessionHeader({ session, now }: { session: LiveSession; now: Date }) {
  const pill = sessionStatusPill(session, now);
  const join = joinUrl(session, now);
  return (
    <div className="flex items-end justify-between gap-6">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="font-display text-display-xs font-semibold text-gray-900">
          {session.title}
        </h1>
        <div className="flex items-center gap-4 text-xs text-gray-700">
          <span className="flex items-center gap-1">
            <CalendarMini className="text-gray-400" />
            {sessionWhenLabel(session)}
          </span>
          <span className="flex items-center gap-1">
            <Users01 className="size-3.5 text-gray-400" />
            {plural(session.expected, "learner")}
          </span>
          <span className="text-gray-500">{session.cohort.title}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Badge tone={pill.tone}>{pill.label}</Badge>
        <Button variant="secondary" size="sm" disabled>
          <Edit03 className="size-5" />
          Edit session
        </Button>
        {join ? (
          <StartSessionLink url={join} title={session.title} variant="primary" />
        ) : (
          <Button size="sm" disabled>
            <VideoRecorder className="size-5" />
            Start session
          </Button>
        )}
      </div>
    </div>
  );
}
