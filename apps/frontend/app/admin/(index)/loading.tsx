import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton, SkeletonCard, SkeletonPage, SkeletonTiles } from "@/components/ui/skeleton";
import { firstName } from "@/lib/admin-display";
import { requireAdmin } from "@/lib/session";

/**
 * The dashboard while its figures load. The greeting is the page's own —
 * `requireAdmin` is React-cached and the admin layout already called it, so
 * this costs no second /auth/me and the title does not change on arrival.
 */
export default async function DashboardLoading() {
  const user = await requireAdmin();
  return (
    <AdminShell pathname="/admin" title={`Welcome back, ${firstName(user.name)} 👋🏽`}>
      <SkeletonPage>
        <SkeletonTiles count={4} className="grid-cols-4" tileClassName="h-[148px]" />
        <SkeletonTiles count={3} className="grid-cols-3" tileClassName="h-[110px]" />
        <div className="grid grid-cols-[735fr_360fr] gap-6">
          <div className="flex flex-col gap-6">
            <SkeletonCard>
              <Skeleton className="h-64 w-full" />
            </SkeletonCard>
            <SkeletonCard>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
            </SkeletonCard>
          </div>
          <div className="flex flex-col gap-6">
            <SkeletonCard className="h-[461px]">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </SkeletonCard>
            <SkeletonCard>
              <div className="grid grid-cols-2 gap-3">
                {Array.from({ length: 4 }, (_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            </SkeletonCard>
          </div>
        </div>
      </SkeletonPage>
    </AdminShell>
  );
}
