import { logout } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Admin" };

/**
 * Admin landing page — where `login` sends a user holding the admin role.
 *
 * A placeholder, like /dashboard: there is no Figma design for the admin
 * application itself yet, only for its auth screens.
 */
export default async function AdminDashboardPage() {
  const user = await requireAdmin();

  return (
    <main className="mx-auto max-w-[720px] px-6 py-24">
      <h1 className="font-display text-display-lg text-primary-700">Admin</h1>
      <p className="mt-4 text-base text-primary-500">
        Signed in as {user.name} ({user.roles.join(", ")}).
      </p>
      <form action={logout} className="mt-6">
        <Button type="submit" variant="secondary">
          Log out
        </Button>
      </form>
    </main>
  );
}
