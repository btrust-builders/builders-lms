import { AudienceChips } from "@/components/admin/audience-chips";
import { Archive, Edit02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { relativeAge } from "@/lib/admin-display";
import type { Notice } from "@/lib/types/notices";
import { NOTICE_KIND_TONES } from "@/lib/validation/admin-options";

/**
 * One notice on the Notices & Events page — Figma 12489:72683.
 *
 * A superset of the dashboard's row (`dashboard/latest-notices.tsx`): it adds
 * the audience chips and the two row actions. The two are NOT shared — this is
 * instance two of a notice block, and the repo's rule is that two instances is
 * not a pattern. What must not drift between them, `NOTICE_KIND_TONES` and
 * `relativeAge()`, was pulled up instead.
 *
 * Edit and archive are drawn and disabled. Archive is the cohort-Archive
 * situation exactly: no archived view, no Archived state, so a successful
 * archive would leave the notice nowhere.
 */
export function NoticeBlock({ notice }: { notice: Notice }) {
  return (
    <li className="flex flex-col gap-2 border-b border-gray-200 py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <Badge tone={NOTICE_KIND_TONES[notice.kind]} dot>
          {notice.kind}
        </Badge>
        <span className="text-xs whitespace-nowrap text-gray-500">
          {relativeAge(notice.createdAt)}
        </span>
      </div>
      <p className="text-sm font-medium text-gray-600">{notice.title}</p>
      <p className="text-sm text-gray-600">{notice.body}</p>

      <div className="flex items-center justify-between gap-2 pt-1">
        <AudienceChips audience={notice.audience} />
        <div className="flex shrink-0 items-center gap-3.5">
          <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${notice.title}`}>
            <Edit02 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-sm" disabled aria-label={`Archive ${notice.title}`}>
            <Archive className="size-4" />
          </Button>
        </div>
      </div>
    </li>
  );
}
