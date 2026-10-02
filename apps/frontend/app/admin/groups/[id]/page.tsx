import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { GroupHeader } from "@/components/admin/group/group-header";
import { GroupRosterCard } from "@/components/admin/group/group-roster-card";
import { AlertTriangle } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getGroupDetail } from "@/lib/api/groups";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Group" };

/**
 * Group detail — Figma 12489:91120, from `GET /groups/{slug}` and its
 * members.
 *
 * Two rows and nothing else — deliberately NO KPI tile row; the comp draws
 * none. `?page=` is shape-checked here and clamped by the server.
 */
export default async function GroupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const query = await searchParams;
  const requestedPage = asPageNumber(one(query, "page"));

  // Concurrent, with its own `.catch`. A 404 is `null` (no such group); any
  // other failure is `undefined` and renders an inline error instead.
  const [, detail] = await Promise.all([
    requireAdmin(),
    getGroupDetail(id, requestedPage).catch(() => undefined),
  ]);

  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <AdminShell pathname="/admin/groups" back={{ href: "/admin/groups", label: "Back to groups" }}>
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} message="Could not load this group. Refresh to try again." />
        </Card>
      </AdminShell>
    );
  }

  const { group, roster } = detail;
  const hrefFor = (next: number) =>
    next === 1 ? `/admin/groups/${group.slug}` : `/admin/groups/${group.slug}?page=${next}`;

  return (
    <AdminShell
      // The section root, so the sidebar's prefix match keeps Groups lit.
      pathname="/admin/groups"
      back={{ href: "/admin/groups", label: "Back to groups" }}
    >
      {/* AdminShell stacks its children with gap-8. */}
      <GroupHeader group={group} memberCount={roster.total} />
      <GroupRosterCard
        groupSlug={group.slug}
        pathwaySlug={group.pathwaySlug}
        members={roster.learners}
        total={roster.total}
        page={roster.page}
        totalPages={roster.totalPages}
        hrefFor={hrefFor}
      />
    </AdminShell>
  );
}
