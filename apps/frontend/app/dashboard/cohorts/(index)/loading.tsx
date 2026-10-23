import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonGridCard, SkeletonPage, SkeletonTiles } from "@/components/ui/skeleton";

export default function FacultyCohortsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/cohorts"
      title="Cohorts"
      description="Cohorts you are assigned to across live cohorts and self-paced tracks."
    >
      <SkeletonPage>
        <SkeletonTiles count={3} className="grid-cols-3" />
        <SkeletonGridCard itemClassName="h-[220px]" />
      </SkeletonPage>
    </FacultyShell>
  );
}
