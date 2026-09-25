import { PostNoticeButton } from "@/components/admin/post-notice-dialog";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import type { Notice, NoticeKind } from "@/lib/types/admin";

const KIND_TONE: Record<NoticeKind, BadgeTone> = {
  Announcement: "green",
  Deadline: "red",
  Resources: "gray",
};

/**
 * "Latest Notices" — Figma 12489:71705, the 360px right-hand panel.
 *
 * The list scrolls inside a fixed-height panel in the design (it is drawn with
 * a scrollbar), so the height is capped here rather than letting the column
 * grow past the Quick Links card beneath it.
 */
export function LatestNoticesCard({ notices }: { notices: Notice[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Latest Notices" divider />

      {/* A fixed viewport, not a cap. The design draws this panel 626px tall
          with a scrollbar, i.e. a window onto a longer list; 461px is what is
          left of 626 after the padding (48), heading and rule (45), two 16px
          gaps and the 40px button. Fixing it keeps the panel the designed
          height and lands Quick Links at y=1076 as drawn. With only three
          fixture notices there is slack at the bottom that real data fills. */}
      <ul className="flex h-[461px] flex-col gap-4 overflow-y-auto pr-1">
        {notices.map((notice) => (
          <li key={notice.id} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <Badge tone={KIND_TONE[notice.kind]} dot>
                {notice.kind}
              </Badge>
              <span className="text-xs whitespace-nowrap text-gray-500">{notice.age}</span>
            </div>
            <p className="text-sm font-semibold text-gray-900">{notice.title}</p>
            <p className="text-sm text-gray-600">{notice.body}</p>
          </li>
        ))}
      </ul>

      <PostNoticeButton size="sm" className="w-full" />
    </Card>
  );
}
