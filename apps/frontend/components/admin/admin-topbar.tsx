import { PostNoticeButton } from "@/components/admin/post-notice-dialog";
import { Bell01, SearchLg } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface AdminTopbarProps {
  title: string;
  /** Rendered under the title, e.g. "Monday, 22 June." */
  date: string;
  /** The yellow attention pill. Omitted when there is nothing pending. */
  attention?: string;
}

/**
 * The 64px header both admin screens share — Figma 12489:71753 (dashboard) and
 * 12489:72273 (users), identical frames with a different title.
 *
 * The search field and the bell are presentational for now: there is no global
 * search endpoint and no notifications table, so wiring either would be
 * inventing behaviour the design does not specify.
 *
 * They set the rule the rest of the admin section follows: a control the design
 * draws but nothing implements is rendered as drawn and marked `disabled`, so
 * it never becomes a focusable dead end. The unbuilt sidebar destinations are
 * the one exception — they are not controls, so they are inert spans instead
 * (see admin-sidebar.tsx).
 */
export function AdminTopbar({ title, date, attention }: AdminTopbarProps) {
  return (
    <header className="flex items-center justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-display-sm text-gray-900">{title}</h1>
        <div className="flex items-center gap-4">
          <p className="text-sm text-gray-900">{date}</p>
          {attention ? (
            <Badge tone="yellow" dot>
              {attention}
            </Badge>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Input
          type="search"
          id="lms-global-search"
          name="q"
          disabled
          aria-label="Search globally across the LMS"
          placeholder="Search globally across the LMS ..."
          leadingIcon={<SearchLg className="text-gray-400" />}
          // Figma draws the topbar field shorter and lighter than the 44px
          // gray-300 field the rest of the app uses, and with no shadow.
          containerClassName="w-[353px]"
          controlClassName="h-10 border-gray-200 shadow-none"
          className="text-sm placeholder:text-gray-400"
        />
        <button
          type="button"
          disabled
          aria-label="Notifications"
          className={buttonClasses({
            variant: "secondary",
            size: "icon",
            className: "rounded-md border-gray-200 text-gray-500",
          })}
        >
          <Bell01 />
        </button>
        <PostNoticeButton size="sm" />
      </div>
    </header>
  );
}
