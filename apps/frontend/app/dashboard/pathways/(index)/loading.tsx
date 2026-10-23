import { FacultyShell } from "@/components/faculty/faculty-shell";
import {
  SkeletonGridCard,
  SkeletonPage,
  SkeletonTableCard,
  SkeletonTiles,
} from "@/components/ui/skeleton";

export default function FacultyPathwaysLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/pathways"
      title="Pathways"
      description="Curriculums you are assigned to across live cohorts and self-paced tracks"
    >
      <SkeletonPage>
        <SkeletonTiles count={4} className="grid-cols-4" />
        <SkeletonGridCard itemClassName="h-[282px]" />
        <SkeletonTableCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
