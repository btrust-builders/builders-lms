import { FacultyShell } from "@/components/faculty/faculty-shell";
import {
  SkeletonCard,
  SkeletonDetailHeader,
  SkeletonPage,
  SkeletonTiles,
} from "@/components/ui/skeleton";

export default function FacultyCohortLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/cohorts"
      back={{ href: "/dashboard/cohorts", label: "Back to cohorts" }}
    >
      <SkeletonPage>
        <SkeletonDetailHeader />
        <SkeletonTiles count={4} className="grid-cols-4" />
        <SkeletonCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
