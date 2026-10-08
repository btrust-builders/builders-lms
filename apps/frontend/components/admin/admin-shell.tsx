import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { AdminTopbar, type AdminHeading } from "@/components/admin/admin-topbar";
import { adminDisplayRole, todayLabel } from "@/lib/admin-display";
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
 * The signed-in user and the date are section-wide, so the shell derives them
 * rather than making every page rebuild the same props. `requireAdmin()` is free here — `requireUser` is React-`cache`d, so the
 * page's own call and this one share a single /auth/me per request.
 *
 * The sidebar is pinned and only the right-hand panel scrolls. The row is given
 * a definite height so the panel, stretching to fill it, becomes the scroll
 * container; without that the document scrolls and the nav leaves with it, and
 * both frames are taller than 1024 so that happens immediately.
 *
 * The design specifies 1440x1024 and nothing else. Below `xl` the sidebar
 * collapses to an icon rail (see AdminSidebar) rather than leaving or becoming
 * a drawer — our call, not the designer's: a drawer needs a trigger, a close
 * affordance and focus handling that no frame describes, and the rail needs
 * none of them.
 *
 * The panel-scroll pinning is `lg`-only: below it the document scrolls, since
 * an inner scroll is what mobile browsers handle worst against a collapsing URL
 * bar, so the rail holds still with `sticky` and a `dvh` height instead.
 */
export async function AdminShell({ pathname, action, children, ...heading }: AdminShellProps) {
  const user = await requireAdmin();
  return (
    <div className="flex min-h-screen bg-gray-50 lg:h-screen lg:overflow-hidden">
      <div className="sticky top-0 flex h-dvh shrink-0 self-start lg:static lg:h-auto lg:self-auto">
        <AdminSidebar
          pathname={pathname}
          user={{ name: user.name, role: adminDisplayRole(user.roles) }}
        />
      </div>
      <div className="min-w-0 flex-1 lg:overflow-y-auto">
        <div className="flex flex-col gap-8 p-8">
          <AdminTopbar
            {...heading}
            action={action}
            date={todayLabel()}
          />
          {children}
        </div>
      </div>
    </div>
  );
}
