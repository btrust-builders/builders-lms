import { AdminShell } from "@/components/admin/admin-shell";
import { SkeletonGridCard, SkeletonPage } from "@/components/ui/skeleton";

export default function PathwaysLoading() {
  return (
    <AdminShell
      pathname="/admin/pathways"
      title="Academy Pathways"
      description="Create, edit, and publish learning pathways"
    >
      <SkeletonPage>
        <SkeletonGridCard itemClassName="h-[170px]" />
      </SkeletonPage>
    </AdminShell>
  );
}
