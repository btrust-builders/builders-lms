import { AdminShell } from "@/components/admin/admin-shell";
import { SkeletonGridCard, SkeletonPage } from "@/components/ui/skeleton";

export default function GroupsLoading() {
  return (
    <AdminShell
      pathname="/admin/groups"
      title="Live Cohort Groups"
      description="Review and assign learners into collaborative study groups"
    >
      <SkeletonPage>
        <SkeletonGridCard itemClassName="h-[220px]" />
      </SkeletonPage>
    </AdminShell>
  );
}
