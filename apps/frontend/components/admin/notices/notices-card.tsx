import { NoticeBlock } from "@/components/admin/notices/notice-block";
import { PostNoticeButton } from "@/components/admin/post-notice-dialog";
import { AlertTriangle, Announcement02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { Notice } from "@/lib/types/notices";

/**
 * "Notices" — Figma 12489:72677, the right half of the row of two.
 *
 * Same scroller arithmetic as its sibling, except the footer holds two
 * buttons rather than one — `min-w`, not `w`, at the comp's 138px: "Post
 * Notice" with its icon renders a pixel wider than Figma measures it. "View all" is disabled: there is no notices list
 * screen anywhere in the band.
 *
 * `notices: null` is "could not load", kept apart from "none yet".
 */
export function NoticesCard({ notices }: { notices: Notice[] | null }) {
  return (
    <Card className="flex h-[494px] flex-col gap-4 p-6">
      <CardHeader title="Notices" divider />

      {notices === null ? (
        <div className="flex-1">
          <EmptyState icon={AlertTriangle} message="Could not load notices. Refresh to try again." />
        </div>
      ) : notices.length === 0 ? (
        <div className="flex-1">
          <EmptyState icon={Announcement02} message="No notices yet" />
        </div>
      ) : (
        <ul className="h-[329px] overflow-y-auto pr-1">
          {notices.map((notice) => (
            <NoticeBlock key={notice.id} notice={notice} />
          ))}
        </ul>
      )}

      <div className="flex justify-end gap-3">
        <Button variant="secondary" size="sm" disabled className="min-w-[138px]">
          View all
        </Button>
        <PostNoticeButton size="sm" className="min-w-[138px]" />
      </div>
    </Card>
  );
}
