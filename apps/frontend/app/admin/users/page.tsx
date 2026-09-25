import { AdminShell } from "@/components/admin/admin-shell";
import { UsersTable } from "@/components/admin/users-table";
import { InviteUsersButton } from "@/components/admin/invite-users-dialog";
import {
  Award01,
  BookOpen01,
  ChevronDown,
  SearchLg,
  Users01,
  UsersCheck,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pagination } from "@/components/ui/pagination";
import { StatCard } from "@/components/ui/stat-card";
import { usersDirectory } from "@/lib/mock/admin";
import { one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Manage Users" };

/**
 * Manage Users — Figma "Admin Dashboard > Users" (12489:72115).
 *
 * The directory is mock data (lib/mock/admin.ts): there is no `GET /users`
 * endpoint, and `users` has no avatar or status column. `?page=` is read and
 * reflected in the pagination so the URL contract is settled now, but with a
 * single page of fixtures it does not yet change what is listed.
 */
export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number(one(params, "page") ?? 1) || 1);

  const { users, total, totalPages } = usersDirectory;

  return (
    <AdminShell pathname="/admin/users" title="Manage Users">
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Active Learners"
          value="1,525"
          change={{ value: "out of 1,700" }}
          caption="Across 6 pathways"
          icon={Users01}
          tone="blue"
        />
        <StatCard
          label="Live Cohorts"
          value="2"
          caption="High-touch chaperoned"
          icon={UsersCheck}
          tone="green"
        />
        <StatCard
          label="Self-paced Track"
          value="6"
          caption="Open enrollment track"
          icon={BookOpen01}
          tone="blue"
        />
        <StatCard
          label="Assigned Faculty"
          value="23"
          caption="Classroom organizers"
          icon={Award01}
          tone="teal"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="User Directory"
            badge={<Badge>{total.toLocaleString("en-US")} users</Badge>}
            description="Keep track of all users on the platform"
            actions={
              <>
                <Button variant="secondary" size="sm" disabled>
                  Bulk actions
                  <ChevronDown className="size-5" />
                </Button>
                <InviteUsersButton size="sm" />
              </>
            }
            divider
          />
          <div className="flex items-center gap-2 pb-4">
            <Input
              type="search"
              id="user-directory-search"
              name="q"
              disabled
              aria-label="Search users"
              placeholder="Search users, country, pathways, ..."
              leadingIcon={<SearchLg className="text-gray-400" />}
              containerClassName="min-w-0 flex-1"
              controlClassName="h-10 shadow-none"
              className="text-sm placeholder:text-gray-400"
            />
            <Button variant="secondary" size="sm" disabled>
              Filter
              <ChevronDown className="size-5" />
            </Button>
          </div>
        </div>

        <UsersTable users={users} />

        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={(p) => (p === 1 ? "/admin/users" : `/admin/users?page=${p}`)}
        />
      </Card>
    </AdminShell>
  );
}
