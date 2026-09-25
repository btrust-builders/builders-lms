import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { GroupHeader } from "@/components/admin/group/group-header";
import { GroupRosterCard } from "@/components/admin/group/group-roster-card";
import { getGroupDetail, groupMemberPages } from "@/lib/mock/groups";
import { asPage, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Group" };

/**
 * Group detail — Figma 12489:91120.
 *
 * Two rows and nothing else. There is deliberately NO KPI tile row: the comp's
 * content is about 631 tall and draws none, and the cohort detail next door
 * having five is exactly the argument that would add them here.
 */
export default async function GroupDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();

  const { id } = await params;
  const query = await searchParams;
  // Narrowed against this group's own page count, not only "is a number".
  const page = asPage(one(query, "page"), groupMemberPages(id));

  const detail = getGroupDetail(id, page);
  if (!detail) notFound();

  const { group, members, memberTotal, memberPages } = detail;
  const hrefFor = (next: number) =>
    next === 1 ? `/admin/groups/${group.slug}` : `/admin/groups/${group.slug}?page=${next}`;

  return (
    <AdminShell
      // The section root, so the sidebar's prefix match keeps Groups lit.
      pathname="/admin/groups"
      back={{ href: "/admin/groups", label: "Back to groups" }}
    >
      {/* AdminShell stacks its children with gap-8. */}
      <GroupHeader group={group} memberCount={memberTotal} />
      <GroupRosterCard
        groupId={group.id}
        members={members}
        total={memberTotal}
        page={page}
        totalPages={memberPages}
        hrefFor={hrefFor}
      />
    </AdminShell>
  );
}
