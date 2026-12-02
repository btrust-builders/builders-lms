import { CopyLinkButton } from "@/components/faculty/sessions/copy-link-button";
import { Bell01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { plural } from "@/lib/analytics-display";
import {
  locationLabel,
  meetingUrl,
  sessionFullDateLabel,
  sessionTimeLabel,
} from "@/lib/live-session-display";
import type { LiveSessionDetail } from "@/lib/types/live-sessions";
import { RECORDING } from "@/lib/validation/live-session-options";

/**
 * "Session Details" — Figma 13728:166643: Date, Time, Location (the call's
 * service by name, or the place as stored), Created by and Capacity, then Copy
 * link and Send reminder (drawn disabled: there are no notifications yet).
 *
 * Deviation: a Recording row when there is one — the comp's only place for it
 * is Past Sessions, and the details page is where a teacher looks for it.
 */
export function SessionDetailsCard({ detail }: { detail: LiveSessionDetail }) {
  const { session, recording } = detail;
  const link = meetingUrl(session.location);
  const rows: [string, React.ReactNode][] = [
    ["Date", sessionFullDateLabel(session.date)],
    ["Time", sessionTimeLabel(session)],
    [
      "Location",
      link ? (
        <a
          href={link}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-secondary-500 hover:underline"
        >
          {locationLabel(session.location)}
        </a>
      ) : (
        locationLabel(session.location)
      ),
    ],
    ["Created by", detail.createdBy ?? "—"],
    ["Capacity", detail.capacity === null ? "No limit" : plural(detail.capacity, "learner")],
  ];
  if (recording) {
    const pill = RECORDING[recording.published ? "published" : "unpublished"];
    rows.push([
      "Recording",
      <span key="recording" className="flex items-center justify-end gap-2">
        <Badge tone={pill.tone}>{pill.label}</Badge>
        <a
          href={recording.url}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-secondary-500 hover:underline"
        >
          Watch
        </a>
      </span>,
    ]);
  }

  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Session Details" divider />
      <dl className="flex flex-col gap-2 text-sm">
        {rows.map(([term, value]) => (
          <div key={term} className="flex items-center justify-between gap-4">
            <dt className="text-gray-500">{term}</dt>
            <dd className="min-w-0 truncate text-right text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-3 pt-2">
        {link ? <CopyLinkButton url={link} title={session.title} /> : null}
        <Button variant="secondary" size="sm" className="flex-1" disabled>
          <Bell01 className="size-5" />
          Send reminder
        </Button>
      </div>
    </Card>
  );
}
