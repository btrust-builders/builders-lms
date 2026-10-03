import { AdminShell } from "@/components/admin/admin-shell";
import { SkeletonDetailHeader, SkeletonPage, SkeletonTableCard } from "@/components/ui/skeleton";

export default function GroupLoading() {
  return (
    <AdminShell pathname="/admin/groups" back={{ href: "/admin/groups", label: "Back to groups" }}>
      <SkeletonPage>
        <SkeletonDetailHeader />
        <SkeletonTableCard />
      </SkeletonPage>
    </AdminShell>
  );
}
