import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonGridCard, SkeletonPage, SkeletonTableCard } from "@/components/ui/skeleton";

export default function FacultyGroupsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/groups"
      title="Homegroups"
      description="Small groups inside your cohorts — membership and channels"
    >
      <SkeletonPage>
        <SkeletonGridCard itemClassName="h-[230px]" />
        <SkeletonTableCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
