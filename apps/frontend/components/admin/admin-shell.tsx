import { ADMIN_NAV } from "@/components/admin/admin-nav";
import { PostNoticeButton } from "@/components/admin/post-notice-dialog";
import { AppFrame } from "@/components/layout/app-frame";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar, type AppHeading } from "@/components/layout/app-topbar";
import { requireAdmin } from "@/lib/session";

export type AdminShellProps = AppHeading & {
  pathname: string;
  /**
   * The topbar's primary slot. Defaults to Post Notice, which is what every
   * admin frame draws except Analytics, whose frames draw Export Reports in the
   * same place.
   */
  action?: React.ReactNode;
  children: React.ReactNode;
};

/**
 * Frame for every admin screen: `AppFrame` with the admin sidebar and topbar.
 *
 * Follows the AuthScreen / StepShell pattern: the shell owns the chrome and the
 * spacing rhythm, the page supplies only its title and its sections.
 *
 * The signed-in user is section-wide, so the shell resolves it rather than
 * making every page pass it. `requireAdmin()` is free here — `requireUser` is
 * React-`cache`d, so the page's own call and this one share a single /auth/me
 * per request.
 */
export async function AdminShell({
  pathname,
  action = <PostNoticeButton size="sm" />,
  children,
  ...heading
}: AdminShellProps) {
  const user = await requireAdmin();
  return (
    <AppFrame
      sidebar={<AppSidebar label="Admin" groups={ADMIN_NAV} pathname={pathname} user={user} />}
      topbar={<AppTopbar {...heading} action={action} />}
    >
      {children}
    </AppFrame>
  );
}
