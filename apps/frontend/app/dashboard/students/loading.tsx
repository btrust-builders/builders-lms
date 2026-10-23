import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonPage, SkeletonTableCard } from "@/components/ui/skeleton";

export default function MyStudentsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/students"
      title="My Students"
      description="Keep track of all learners assigned to your cohorts."
    >
      <SkeletonPage>
        <SkeletonTableCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
