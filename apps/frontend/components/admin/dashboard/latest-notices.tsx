import { PostNoticeButton } from "@/components/admin/post-notice-dialog";
import { AlertTriangle, Announcement02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { relativeAge } from "@/lib/admin-display";
import type { Notice } from "@/lib/types/notices";
import { NOTICE_KIND_TONES } from "@/lib/validation/admin-options";

/**
 * "Latest Notices" — Figma 12489:71705, the 360px right-hand panel.
 *
 * The list scrolls inside a fixed-height panel in the design (it is drawn with
 * a scrollbar), so the height is capped here rather than letting the column
 * grow past the Quick Links card beneath it.
 *
 * `notices: null` is "could not load". Both that and "none yet" keep the
 * panel its designed height, so Quick Links does not jump.
 */
export function LatestNoticesCard({ notices }: { notices: Notice[] | null }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Latest Notices" divider />

      {/* A fixed viewport, not a cap. The design draws this panel 626px tall
          with a scrollbar, i.e. a window onto a longer list; 461px is what is
          left of 626 after the padding (48), heading and rule (45), two 16px
          gaps and the 40px button. Fixing it keeps the panel the designed
          height and lands Quick Links at y=1076 as drawn. */}
      {notices === null ? (
        <div className="h-[461px]">
          <EmptyState icon={AlertTriangle} message="Could not load notices. Refresh to try again." />
        </div>
      ) : notices.length === 0 ? (
        <div className="h-[461px]">
          <EmptyState icon={Announcement02} message="No notices yet" />
        </div>
      ) : (
        <ul className="flex h-[461px] flex-col gap-4 overflow-y-auto pr-1">
          {notices.map((notice) => (
            <li key={notice.id} className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge tone={NOTICE_KIND_TONES[notice.kind]} dot>
                  {notice.kind}
                </Badge>
                <span className="text-xs whitespace-nowrap text-gray-500">{relativeAge(notice.createdAt)}</span>
              </div>
              <p className="text-sm font-semibold text-gray-900">{notice.title}</p>
              <p className="text-sm text-gray-600">{notice.body}</p>
            </li>
          ))}
        </ul>
      )}

      <PostNoticeButton size="sm" className="w-full" />
    </Card>
  );
}
