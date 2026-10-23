import { FacultyShell } from "@/components/faculty/faculty-shell";
import {
  SkeletonCard,
  SkeletonDetailHeader,
  SkeletonPage,
  SkeletonTiles,
} from "@/components/ui/skeleton";

export default function FacultyPathwayLoading() {
  return (
    <FacultyShell
      pathname="/dashboard/pathways"
      back={{ href: "/dashboard/pathways", label: "Back to pathways" }}
    >
      <SkeletonPage>
        <SkeletonDetailHeader />
        <SkeletonTiles count={4} className="grid-cols-4" />
        <SkeletonCard />
      </SkeletonPage>
    </FacultyShell>
  );
}
