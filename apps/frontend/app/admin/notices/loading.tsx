import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton, SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function NoticesLoading() {
  return (
    <AdminShell
      pathname="/admin/notices"
      title="Notices & Events"
      description="Broadcast updates to learner and faculty dashboards"
    >
      <SkeletonPage>
        <div className="grid grid-cols-2 gap-6">
          {Array.from({ length: 2 }, (_, i) => (
            <SkeletonCard key={i} className="h-[494px]">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </SkeletonCard>
          ))}
        </div>
        <Skeleton className="h-[560px] rounded-xl" />
      </SkeletonPage>
    </AdminShell>
  );
}
