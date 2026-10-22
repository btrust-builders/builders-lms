import { FACULTY_NAV } from "@/components/faculty/faculty-nav";
import { Announcement02 } from "@/components/icons";
import { AppFrame } from "@/components/layout/app-frame";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { AppTopbar, type AppHeading } from "@/components/layout/app-topbar";
import { Button } from "@/components/ui/button";
import { requireFaculty } from "@/lib/session";

export type FacultyShellProps = AppHeading & {
  pathname: string;
  children: React.ReactNode;
};

/**
 * Frame for every faculty screen: `AppFrame` with the faculty sidebar and the
 * shared topbar. The faculty counterpart of AdminShell.
 *
 * `requireFaculty()` here is the backstop, not the guard — each faculty page
 * still checks for itself (lesson 23). It is free: `requireUser` is
 * React-`cache`d.
 *
 * Post Notice is drawn and disabled. The admin button posts through an
 * admin-only action, and there is no faculty write path for notices yet — so
 * this follows the rule in app-topbar.tsx rather than offering a dialog that
 * could only fail.
 */
export async function FacultyShell({ pathname, children, ...heading }: FacultyShellProps) {
  const user = await requireFaculty();
  return (
    <AppFrame
      sidebar={<AppSidebar label="Faculty" groups={FACULTY_NAV} pathname={pathname} user={user} />}
      topbar={
        <AppTopbar
          {...heading}
          action={
            <Button size="sm" disabled>
              <Announcement02 />
              Post Notice
            </Button>
          }
        />
      }
    >
      {children}
    </AppFrame>
  );
}
