import { FacultyShell } from "@/components/faculty/faculty-shell";
import { Skeleton, SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function LiveSessionLoading() {
  return (
    <FacultyShell pathname="/dashboard/sessions" back={{ href: "/dashboard/sessions", label: "Back" }}>
      <SkeletonPage>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-96" />
          <Skeleton className="h-5 w-64" />
        </div>
        <div className="grid grid-cols-[735fr_360fr] gap-4">
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-64" />
            <SkeletonCard className="h-[420px]" />
            <SkeletonCard className="h-56" />
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-80" />
            <SkeletonCard className="h-64" />
            <SkeletonCard className="h-48" />
          </div>
        </div>
      </SkeletonPage>
    </FacultyShell>
  );
}
