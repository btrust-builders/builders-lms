import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton, SkeletonDetailHeader, SkeletonPage } from "@/components/ui/skeleton";

/**
 * The lecture editor while it loads. The page's back link returns to this
 * pathway's curriculum tab, but a loading file receives no `params`, so it
 * points at the pathways index instead — same label, so the topbar holds
 * still, and it is only on screen until the page arrives.
 */
export default function LectureLoading() {
  return (
    <AdminShell pathname="/admin/pathways" back={{ href: "/admin/pathways", label: "Back" }}>
      <SkeletonPage>
        <Skeleton className="h-4 w-64" />
        <SkeletonDetailHeader />
        <div className="rounded-lg border border-gray-100 bg-white p-8">
          <div className="flex w-[546px] max-w-full flex-col gap-4">
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      </SkeletonPage>
    </AdminShell>
  );
}
