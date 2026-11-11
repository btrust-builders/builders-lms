import { FacultyShell } from "@/components/faculty/faculty-shell";
import { Skeleton, SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function ReviewSubmissionLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/submissions"
      back={{ href: "/dashboard/submissions", label: "Back" }}
    >
      <SkeletonPage>
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-5 w-80" />
        </div>
        <div className="grid grid-cols-[735fr_360fr] gap-4">
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-48" />
            <SkeletonCard className="h-40" />
            <SkeletonCard className="h-96" />
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-[420px]" />
            <SkeletonCard className="h-72" />
          </div>
        </div>
      </SkeletonPage>
    </FacultyShell>
  );
}
