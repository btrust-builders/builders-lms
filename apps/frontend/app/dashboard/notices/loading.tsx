import { FacultyShell } from "@/components/faculty/faculty-shell";
import { Skeleton, SkeletonCard, SkeletonPage, SkeletonTiles } from "@/components/ui/skeleton";

export default function FacultyNoticesLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/notices"
      title="Notices & Events"
      description="Keep your cohort informed and on schedule"
    >
      <SkeletonPage>
        <SkeletonTiles count={3} className="grid-cols-3" />
        <Skeleton className="h-9 w-72" />
        <div className="grid grid-cols-[641fr_454fr] gap-4">
          <SkeletonCard className="h-[760px]">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </SkeletonCard>
          <SkeletonCard className="h-[760px]">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </SkeletonCard>
        </div>
      </SkeletonPage>
    </FacultyShell>
  );
}
