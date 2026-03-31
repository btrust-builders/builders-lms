import { redirect } from "next/navigation";
import { getAuthCookie, clearAuthCookie } from "@/lib/auth";
import { serverFetch } from "@/lib/api-client";
import { logout } from "@/app/actions/auth";
import type { UserResponse } from "@builders-lms/api-types";

export default async function DashboardPage() {
  const token = await getAuthCookie();
  if (!token) {
    redirect("/login");
  }

  let user: UserResponse;
  try {
    user = await serverFetch<UserResponse>("/auth/me", { token });
  } catch {
    await clearAuthCookie();
    redirect("/login");
  }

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
