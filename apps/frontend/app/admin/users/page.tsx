import { AdminShell } from "@/components/admin/admin-shell";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { UserRoleFilter } from "@/components/admin/user-role-filter";
import { UsersTable } from "@/components/admin/users-table";
import { InviteUsersButton } from "@/components/admin/invite-users-dialog";
import {
  AlertTriangle,
  Award01,
  BookOpen01,
  ChevronDown,
  Users01,
  UsersCheck,
} from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { StatCard } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import { listCohorts } from "@/lib/api/cohorts";
import { listUsers } from "@/lib/api/users";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";
import { asUserRoleFilter } from "@/lib/validation/admin-options";

export const metadata = { title: "Manage Users" };

/**
 * Manage Users — Figma "Admin Dashboard > Users" (12489:72115).
 *
 * The directory, the badge and three stat cards come from `GET /users`; Live
 * Cohorts comes from `GET /cohorts`.
 *
 * `?q=` and `?role=` filter server-side through a plain GET form: the query
 * lives in the URL, so it survives a reload, can be shared and works without
 * JavaScript, and submitting drops `?page=` — page 4 of the old results means
 * nothing. `?page=` is shape-checked here and CLAMPED by the server, the only
 * side that knows the total.
 */
export default async function AdminUsersPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = one(params, "q")?.trim() ?? "";
  // An unknown role is a 400 from the API; a hand-edited URL shows everyone.
  const role = asUserRoleFilter(one(params, "role"));
  const requestedPage = asPageNumber(one(params, "page"));

  // Concurrent, with its own `.catch` — load-bearing for the concurrency, for
  // the reason /admin/pathways spells out.
  const [, directory, cohorts] = await Promise.all([
    requireAdmin(),
    listUsers(requestedPage, q, role).catch(() => null),
    listCohorts().catch(() => null),
  ]);

  /** Every link keeps the search and the filter; page 1 is the bare path. */
  const hrefFor = (page: number) => {
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (role) next.set("role", role);
    if (page > 1) next.set("page", String(page));
    const query = next.toString();
    return query ? `/admin/users?${query}` : "/admin/users";
  };

  const summary = directory?.summary;

  return (
    <AdminShell pathname="/admin/users" title="Manage Users">
      <div className="grid grid-cols-4 gap-4">
        {/* Em dashes, not zeroes, when the fetch failed: "0 learners" is a
            claim about the academy, and a failed fetch is not one. */}
        <StatCard
          label="Active Learners"
          value={summary ? summary.activatedLearners.toLocaleString("en-US") : "—"}
          change={summary && { value: `out of ${summary.learners.toLocaleString("en-US")}` }}
          caption={summary ? `Across ${plural(summary.pathways, "pathway")}` : "—"}
          icon={Users01}
          tone="blue"
        />
        <StatCard
          label="Live Cohorts"
          value={cohorts ? String(cohorts.counts.live) : "—"}
          caption="High-touch chaperoned"
          icon={UsersCheck}
          tone="green"
        />
        <StatCard
          label="Self-paced Track"
          value={summary ? summary.selfPacedEnrolments.toLocaleString("en-US") : "—"}
          caption="Open enrollment track"
          icon={BookOpen01}
          tone="blue"
        />
        <StatCard
          label="Assigned Faculty"
          value={summary ? summary.assignedFaculty.toLocaleString("en-US") : "—"}
          caption="Classroom organizers"
          icon={Award01}
          tone="teal"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="User Directory"
            badge={
              // Not `plural()`: it prints the raw number, and this one needs
              // its thousands separator.
              directory && (
                <Badge>
                  {directory.total.toLocaleString("en-US")} {directory.total === 1 ? "user" : "users"}
                </Badge>
              )
            }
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
          <form role="search" method="get" className="pb-4">
            <SearchFilterRow
              id="user-directory-search"
              label="Search users"
              placeholder="Search by name or email..."
              disabled={false}
              defaultValue={q}
              // Keyed on the URL's role so back/forward remounts it with the
              // right value instead of keeping the last one chosen.
              actions={<UserRoleFilter key={role} value={role} />}
            />
          </form>
        </div>

        {directory === null ? (
          <div className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load users. Refresh to try again."
            />
          </div>
        ) : directory.users.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={Users01} message="No users match that search." />
          </div>
        ) : (
          <>
            <UsersTable users={directory.users} />
            <Pagination page={directory.page} totalPages={directory.totalPages} hrefFor={hrefFor} />
          </>
        )}
      </Card>
    </AdminShell>
  );
}
