import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SkeletonPage, SkeletonTableCard, SkeletonTiles } from "@/components/ui/skeleton";

export default function FacultySubmissionsLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/submissions"
      title="Submissions"
      description="Review, score and return learner work"
    >
      <SkeletonPage>
        <SkeletonTiles count={4} className="grid-cols-4" />
        <SkeletonTableCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
