import { AdminShell } from "@/components/admin/admin-shell";
import { SkeletonGridCard, SkeletonPage } from "@/components/ui/skeleton";

export default function CohortsLoading() {
  return (
    <AdminShell
      pathname="/admin/cohorts"
      title="Cohorts"
      description="Manage live cohorts, capacity, dates, and faculty"
    >
      <SkeletonPage>
        <SkeletonGridCard itemClassName="h-[220px]" />
      </SkeletonPage>
    </AdminShell>
  );
}
