import { logout } from "@/app/actions/auth";
import { FacultyDashboard } from "@/components/faculty/dashboard/faculty-dashboard";
import { isInstructor, requireUser } from "@/lib/session";

export const metadata = { title: "Dashboard" };

/**
 * `/dashboard` serves two roles. An instructor gets the faculty dashboard; any
 * other signed-in user gets the placeholder below until the student app lands.
 * A branch rather than a redirect: both live at the same URL by design, and a
 * redirect from here to `landingPath` would loop.
 */
export default async function DashboardPage() {
  const user = await requireUser();
  if (isInstructor(user)) return <FacultyDashboard user={user} />;

  return (
    <main style={{ maxWidth: 600, margin: "80px auto", padding: "0 16px" }}>
      <h1>Dashboard</h1>
      <div>
        <p>
          Welcome, <strong>{user.name}</strong>
        </p>
        <p>Email: {user.email}</p>
        <p>Roles: {user.roles.join(", ")}</p>
        <form action={logout}>
          <button
            type="submit"
            style={{ padding: "8px 24px", marginTop: 16 }}
          >
            Logout
          </button>
        </form>
      </div>
    </main>
  );
}
