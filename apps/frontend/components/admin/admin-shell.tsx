import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar, type AdminHeading } from "@/components/admin/admin-topbar";
import { adminDisplayRole, todayLabel } from "@/lib/admin-display";
import { pendingActionsCount } from "@/lib/mock/admin";
import { noticeCount } from "@/lib/mock/notices";
import { requireAdmin } from "@/lib/session";

export type AdminShellProps = AdminHeading & {
  pathname: string;
  /** Forwarded to the topbar's primary slot; see `AdminTopbarProps.action`. */
  action?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Frame for every admin screen — the 265px sidebar beside a 1175px body padded
 * 32px, giving the 1111px content column both Figma frames are built on.
 *
 * Follows the AuthScreen / StepShell pattern: the shell owns the chrome and the
 * spacing rhythm, the page supplies only its title and its sections.
 *
 * The signed-in user, the date and the attention count are section-wide, so the
 * shell derives them rather than making every page rebuild the same three
 * props. `requireAdmin()` is free here — `requireUser` is React-`cache`d, so the
 * page's own call and this one share a single /auth/me per request.
 *
 * The sidebar is pinned and only the right-hand panel scrolls. The row is given
 * a definite height so the panel, stretching to fill it, becomes the scroll
 * container; without that the document scrolls and the nav leaves with it, and
 * both frames are taller than 1024 so that happens immediately.
 *
 * The design specifies 1440x1024 and nothing else. Below `lg` the sidebar is
 * dropped rather than made into a drawer — that is our call, not the
 * designer's, and matches how SplitPanelLayout handles the same gap. A drawer
 * needs a trigger, a close affordance and focus handling that no frame
 * describes, so guessing at one would be inventing design. The pinning is
 * likewise `lg`-only: with no sidebar to hold still it would buy nothing, and
 * it would trade the document scroll for an inner one, which is the case
 * mobile browsers handle worst against a collapsing URL bar.
 */
export async function AdminShell({ pathname, action, children, ...heading }: AdminShellProps) {
  const user = await requireAdmin();
  return (
    <div className="flex min-h-screen bg-gray-50 lg:h-screen lg:overflow-hidden">
      <div className="hidden shrink-0 lg:flex">
        <AdminSidebar
          pathname={pathname}
          noticeCount={noticeCount()}
          user={{ name: user.name, role: adminDisplayRole(user.roles) }}
        />
      </div>
      <div className="min-w-0 flex-1 lg:overflow-y-auto">
        <div className="flex flex-col gap-8 p-8">
          <AdminTopbar
            {...heading}
            action={action}
            date={todayLabel()}
            attention={`${pendingActionsCount} items need your attention`}
          />
          {children}
        </div>
      </div>
    </div>
  );
}
