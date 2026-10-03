import { AdminShell } from "@/components/admin/admin-shell";
import {
  Skeleton,
  SkeletonCard,
  SkeletonDetailHeader,
  SkeletonPage,
  SkeletonTiles,
} from "@/components/ui/skeleton";

export default function PathwayLoading() {
  return (
    <AdminShell
      pathname="/admin/pathways"
      back={{ href: "/admin/pathways", label: "Back to pathways" }}
    >
      <SkeletonPage>
        <SkeletonDetailHeader />
        <div className="grid grid-cols-[320px_1fr] gap-6">
          <Skeleton className="h-full min-h-[200px] rounded-xl" />
          <SkeletonTiles count={4} className="grid-cols-2" />
        </div>
        <Skeleton className="h-11 w-72 rounded-lg" />
        <SkeletonTiles count={3} className="grid-cols-3" tileClassName="h-[110px]" />
        <Skeleton className="h-10 w-full max-w-[560px]" />
        <SkeletonCard>
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </SkeletonCard>
      </SkeletonPage>
    </AdminShell>
  );
}
