import { CopyLinkButton } from "@/components/faculty/sessions/copy-link-button";
import { ScheduleSessionButton } from "@/components/faculty/sessions/schedule-session-button";
import {
  SessionDateTile,
  SessionMeta,
  StartSessionLink,
} from "@/components/faculty/sessions/session-parts";
import { ArrowUpRight, Calendar, VideoRecorder } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TextLink } from "@/components/ui/text-link";
import { joinUrl, meetingUrl, sessionHref, timeUntil } from "@/lib/live-session-display";
import type { LiveSession, UpcomingSessions } from "@/lib/types/live-sessions";
import type { DraftCohort } from "@/lib/session-draft-store";
import { cn } from "@/lib/utils";

/**
 * "Upcoming Sessions" — Figma 13728:165091 (the index) and 13728:171516 (a
 * cohort's Scheduled Sessions tab, which leads with the Next Session hero,
 * `hero`). The sessions not yet ended, soonest first: a session under way
 * leads.
 *
 * Each row: Details, and Start Session where `joinUrl` allows it, else Copy
 * link where the location is a link. Schedule session opens the Schedule Live
 * Session wizard — with `cohort` chosen, on a cohort's tab. Sync calendar is
 * drawn disabled: there is no calendar integration yet.
 *
 * `total` may exceed the rows shown (the API sends the next five); the badge
 * counts them all and the card says how many it shows.
 */
export function UpcomingSessionsCard({
  upcoming: { sessions, total },
  now,
  hero = false,
  cohort,
}: {
  upcoming: UpcomingSessions;
  now: Date;
  hero?: boolean;
  /** The cohort whose tab this is; Schedule session starts with it chosen. */
  cohort?: DraftCohort;
}) {
  const [next] = sessions;
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Upcoming Sessions"
        badge={<Badge>{total}</Badge>}
        actions={
          <>
            <Button variant="secondary" size="sm" disabled>
              <Calendar className="size-5" />
              Sync calendar
            </Button>
            <ScheduleSessionButton cohort={cohort} />
          </>
        }
        divider
      />
      {next === undefined ? (
        <EmptyState icon={VideoRecorder} message="No upcoming sessions" />
      ) : (
        <>
          {hero ? <NextSessionHero session={next} now={now} /> : null}
          <ul className="flex flex-col gap-4">
            {sessions.map((session) => (
              <SessionRow key={session.id} session={session} now={now} />
            ))}
          </ul>
          {total > sessions.length ? (
            <p className="text-sm text-gray-500">
              Showing the next {sessions.length} of {total}.
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}

function SessionRow({ session, now }: { session: LiveSession; now: Date }) {
  const join = joinUrl(session, now);
  const link = meetingUrl(session.location);
  return (
    <li className="flex items-center gap-4 border-b border-gray-200 pb-4">
      <SessionDateTile date={session.date} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="truncate text-base text-gray-600">{session.title}</p>
        <SessionMeta session={session} />
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <TextLink
          href={sessionHref(session.id)}
          aria-label={`Details of ${session.title}`}
          className="text-sm"
        >
          Details
        </TextLink>
        {join ? (
          <StartSessionLink url={join} title={session.title} />
        ) : link ? (
          <CopyLinkButton url={link} title={session.title} />
        ) : null}
      </div>
    </li>
  );
}

/**
 * "Next Session" — Figma 13728:171765: the soonest session on the comp's
 * gradient (its own image, `public/images/next-session.webp`), with how soon
 * it starts, its page, and Start Session when `joinUrl` allows it.
 */
function NextSessionHero({ session, now }: { session: LiveSession; now: Date }) {
  const soon = session.status === "live" ? "Live now" : `In ${timeUntil(session.startsAt, now)}`;
  return (
    <section
      aria-label="Next session"
      className={cn(
        "flex flex-col gap-4 overflow-hidden rounded-lg p-6",
        "bg-secondary-700 bg-[url('/images/next-session.webp')] bg-cover bg-center",
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <p className="text-base text-white">Next Session</p>
        <Badge tone="blue" dot>
          {soon}
        </Badge>
      </div>
      <div className="flex items-center gap-4">
        <SessionDateTile date={session.date} dark />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className="truncate text-base font-semibold text-white">{session.title}</p>
          <SessionMeta session={session} dark />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ButtonLink href={sessionHref(session.id)} variant="secondary" size="sm">
            <ArrowUpRight className="size-5" />
            Session Page
          </ButtonLink>
          <StartSessionLink url={joinUrl(session, now)} title={session.title} />
        </div>
      </div>
    </section>
  );
}
