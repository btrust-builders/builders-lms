import { AdminShell } from "@/components/admin/admin-shell";
import {
  Skeleton,
  SkeletonCard,
  SkeletonDetailHeader,
  SkeletonPage,
  SkeletonTableCard,
  SkeletonTiles,
} from "@/components/ui/skeleton";

export default function CohortLoading() {
  return (
    <AdminShell pathname="/admin/cohorts" back={{ href: "/admin/cohorts", label: "Back to cohorts" }}>
      <SkeletonPage>
        <SkeletonDetailHeader />
        <SkeletonTiles count={5} className="grid-cols-5" />
        <SkeletonTableCard />
        <SkeletonCard>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        </SkeletonCard>
      </SkeletonPage>
    </AdminShell>
  );
}
