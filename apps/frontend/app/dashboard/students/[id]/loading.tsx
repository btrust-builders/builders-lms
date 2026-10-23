import { FacultyShell } from "@/components/faculty/faculty-shell";
import { Skeleton, SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function StudentProfileLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/students"
      back={{ href: "/dashboard/students", label: "Back to students" }}
    >
      <SkeletonPage>
        <div className="flex items-center gap-6">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-5 w-48" />
          </div>
        </div>
        <div className="grid grid-cols-[735fr_360fr] gap-4">
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-40" />
            <SkeletonCard className="h-56" />
            <SkeletonCard className="h-80" />
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-[540px]" />
            <SkeletonCard className="h-80" />
          </div>
        </div>
      </SkeletonPage>
    </FacultyShell>
  );
}
