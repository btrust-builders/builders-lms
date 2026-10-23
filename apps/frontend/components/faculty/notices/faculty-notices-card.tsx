import { AudienceMeta, FacultyListCard } from "@/components/faculty/notices/faculty-list-card";
import { Announcement02, Archive, CalendarMini, Edit03, User01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { relativeAge, sentLabel } from "@/lib/admin-display";
import type { Notice } from "@/lib/types/notices";
import { NOTICE_KIND_TONES } from "@/lib/validation/admin-options";

/**
 * One notice on the faculty Notices & Events page — Figma 13728:163258.
 *
 * Instance three of a notice block, after the dashboard's row and admin's
 * `NoticeBlock`, and drawn differently from both: a bordered card with an
 * author / date sent / audience footer. Not folded into `NoticeBlock` — the two
 * share the badge, the age and the title, which are already shared
 * (`NOTICE_KIND_TONES`, `relativeAge()`); the rest is a different layout.
 *
 * Deviations: "Pinned to top" is not drawn (notices have no pin). The author is
 * underlined as drawn but plain text: there is no profile page to link to.
 * Edit and Archive are drawn and disabled — faculty have no write path.
 */
function FacultyNoticeBlock({ notice }: { notice: Notice }) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <Badge tone={NOTICE_KIND_TONES[notice.kind]} dot>
            {notice.kind}
          </Badge>
          <span className="text-xs font-medium whitespace-nowrap text-gray-500">
            {relativeAge(notice.createdAt)}
          </span>
        </div>
        <p className="text-sm font-medium text-gray-600">{notice.title}</p>
      </div>
      <p className="text-sm text-gray-600">{notice.body}</p>

      <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3">
        <div className="flex min-w-0 items-center gap-4 text-xs text-gray-500">
          {notice.author ? (
            <span className="flex shrink-0 items-center gap-1">
              <User01 className="text-gray-400" />
              <span className="sr-only">Posted by</span>
              <span className="font-medium underline">{notice.author}</span>
            </span>
          ) : null}
          <span className="flex shrink-0 items-center gap-1">
            <CalendarMini className="text-gray-400" />
            Date sent • {sentLabel(notice.createdAt)}
          </span>
          <AudienceMeta audience={notice.audience} />
        </div>
        <div className="flex shrink-0 items-center gap-3.5">
          <Button
            variant="link"
            size="inline"
            disabled
            aria-label={`Edit ${notice.title}`}
            className="gap-2"
          >
            Edit
            <Edit03 className="text-gray-400" />
          </Button>
          <Button variant="ghost" size="icon-sm" disabled aria-label={`Archive ${notice.title}`}>
            <Archive className="size-4" />
          </Button>
        </div>
      </div>
    </li>
  );
}

/** "Notices" — the left card of the faculty Notices & Events tab (13728:163190). */
export function FacultyNoticesCard({ notices }: { notices: Notice[] | null }) {
  return (
    <FacultyListCard
      title="Notices"
      searchId="faculty-notice-search"
      searchLabel="Search notices"
      items={notices}
      errorMessage="Could not load notices. Refresh to try again."
      empty={{ icon: Announcement02, message: "No notices yet" }}
      listClassName="max-h-[1012px]"
      renderItem={(notice) => <FacultyNoticeBlock key={notice.id} notice={notice} />}
    />
  );
}
