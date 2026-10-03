import { AdminShell } from "@/components/admin/admin-shell";
import { ExportReportsButton } from "@/components/admin/analytics/export-reports-button";
import { Skeleton, SkeletonCard, SkeletonPage, SkeletonTiles } from "@/components/ui/skeleton";

export default function AnalyticsLoading() {
  return (
    <AdminShell
      pathname="/admin/analytics"
      title="Program Analytics"
      description="Live metrics across all users, pathways, and cohorts"
      action={<ExportReportsButton />}
    >
      <SkeletonPage>
        <Skeleton className="h-10 w-80" />
        <SkeletonTiles count={4} className="grid-cols-4" tileClassName="h-[148px]" />
        <div className="grid grid-cols-[727fr_360fr] gap-6">
          <div className="flex flex-col gap-6">
            <SkeletonCard>
              <Skeleton className="h-72 w-full" />
            </SkeletonCard>
            <SkeletonCard>
              <Skeleton className="h-40 w-full" />
            </SkeletonCard>
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard>
              <Skeleton className="h-56 w-full" />
            </SkeletonCard>
            <SkeletonCard>
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </SkeletonCard>
          </div>
        </div>
      </SkeletonPage>
    </AdminShell>
  );
}
