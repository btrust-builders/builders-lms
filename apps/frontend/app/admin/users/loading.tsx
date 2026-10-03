import { AdminShell } from "@/components/admin/admin-shell";
import { SkeletonPage, SkeletonTableCard, SkeletonTiles } from "@/components/ui/skeleton";

export default function UsersLoading() {
  return (
    <AdminShell pathname="/admin/users" title="Manage Users">
      <SkeletonPage>
        <SkeletonTiles count={4} className="grid-cols-4" tileClassName="h-[148px]" />
        <SkeletonTableCard />
      </SkeletonPage>
    </AdminShell>
  );
}
