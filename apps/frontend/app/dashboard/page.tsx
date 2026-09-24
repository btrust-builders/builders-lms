import { logout } from "@/app/actions/auth";
import { requireUser } from "@/lib/session";

export default async function DashboardPage() {
  const user = await requireUser();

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
