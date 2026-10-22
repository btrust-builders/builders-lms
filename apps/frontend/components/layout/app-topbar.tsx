import { Bell01, SearchLg } from "@/components/icons";
import { BackLink } from "@/components/ui/back-link";
import { buttonClasses } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { todayLabel } from "@/lib/admin-display";

/**
 * The left-hand side is one or the other, never both, so the two are written as
 * a union: passing a title alongside a back link used to typecheck and then be
 * silently dropped, which is how the pathway detail page came to pass one.
 *
 * `description` replaces the date with a sentence. The Pathways index is drawn
 * that way — "Create, edit, and publish learning pathways" — where the
 * dashboard and users screens show the date. The comp also draws a yellow
 * "N items need your attention" pill beside it; nothing feeds a pending queue
 * yet, so it is not drawn until one exists.
 */
export type AppHeading =
  | {
      title: string;
      description?: string;
      /**
       * Drawn after the line under the title — the faculty dashboard's cohort
       * badges. Part of the title branch, so a back-link heading cannot be
       * handed one to drop.
       */
      meta?: React.ReactNode;
      back?: never;
    }
  | { back: { href: string; label: string }; title?: never; description?: never; meta?: never };

export type AppTopbarProps = AppHeading & {
  /**
   * The primary button at the end of the row. Required rather than defaulted:
   * which button belongs there is the section's call (AdminShell supplies Post
   * Notice), and a slot rather than a `hidePostNotice` flag, because a boolean
   * that suppresses one button and offers no way to draw another is the dead
   * prop lesson 47 is about.
   */
  action: React.ReactNode;
};

/**
 * The 64px header every signed-in screen shares — Figma 12489:71753 (admin
 * dashboard), 12489:72273 (users) and 13728:147423 (faculty dashboard): the
 * same frame with a different title.
 *
 * The search field and the bell are presentational for now: there is no global
 * search endpoint and no notifications table, so wiring either would be
 * inventing behaviour the design does not specify.
 *
 * They set the rule the rest of the app follows: a control the design draws but
 * nothing implements is rendered as drawn and marked `disabled`, so it never
 * becomes a focusable dead end. The unbuilt sidebar destinations are the one
 * exception — they are not controls, so they are inert spans instead (see
 * app-sidebar.tsx).
 */
export function AppTopbar({ title, meta, description, back, action }: AppTopbarProps) {
  // The date is section-wide and rendered on the server, like `relativeAge`:
  // a client clock would disagree across midnight and fail hydration.
  const subline = description ? (
    <p className="text-sm text-gray-500">{description}</p>
  ) : (
    <p className="text-sm text-gray-900">{todayLabel()}</p>
  );
  return (
    <header className="flex items-center justify-between">
      {back ? (
        <BackLink href={back.href}>{back.label}</BackLink>
      ) : (
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-sm text-gray-900">{title}</h1>
          {/* No wrapper without `meta`, so a plain heading's DOM is unchanged. */}
          {meta ? (
            <div className="flex flex-wrap items-center gap-2">
              {subline}
              {meta}
            </div>
          ) : (
            subline
          )}
        </div>
      )}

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
        {action}
      </div>
    </header>
  );
}
