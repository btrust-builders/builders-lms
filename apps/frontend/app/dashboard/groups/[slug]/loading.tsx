import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonDetailHeader, SkeletonPage, SkeletonTableCard } from "@/components/ui/skeleton";

export default function FacultyGroupLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/groups"
      back={{ href: "/dashboard/groups", label: "Back to homegroups" }}
    >
      <SkeletonPage>
        <SkeletonDetailHeader />
        <SkeletonTableCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
