import { FacultyShell } from "@/components/faculty/faculty-shell";
import { Skeleton, SkeletonCard, SkeletonPage, SkeletonTiles } from "@/components/ui/skeleton";

export default function FacultyAnalyticsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/analytics"
      title="Analytics"
      description="How your cohort is performing"
    >
      <SkeletonPage>
        <Skeleton className="h-10 w-96" />
        <SkeletonTiles count={4} className="grid-cols-4" tileClassName="h-[148px]" />
        <div className="grid grid-cols-[727fr_360fr] gap-4">
          <div className="flex flex-col gap-4">
            <SkeletonCard>
              <Skeleton className="h-40 w-full" />
            </SkeletonCard>
            <div className="grid grid-cols-2 gap-4">
              <SkeletonCard>
                <Skeleton className="h-56 w-full" />
              </SkeletonCard>
              <SkeletonCard>
                <Skeleton className="h-56 w-full" />
              </SkeletonCard>
            </div>
          </div>
          <div className="flex flex-col gap-4">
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
    </FacultyShell>
  );
}
