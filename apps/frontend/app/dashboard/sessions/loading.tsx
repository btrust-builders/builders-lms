import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function LiveSessionsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/sessions"
      title="Live Sessions"
      description="Schedule, run and follow up on cohort sessions"
    >
      <SkeletonPage>
        <div className="grid grid-cols-[735fr_360fr] gap-4">
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-[386px]" />
            <SkeletonCard className="h-[448px]" />
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-72" />
            <SkeletonCard className="h-[370px]" />
            <SkeletonCard className="h-64" />
          </div>
        </div>
      </SkeletonPage>
    </FacultyShell>
  );
}
