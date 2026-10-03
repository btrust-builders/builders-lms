import { AdminShell } from "@/components/admin/admin-shell";
import { Skeleton, SkeletonCard, SkeletonPage } from "@/components/ui/skeleton";

export default function IntegrationsLoading() {
  return (
    <AdminShell
      pathname="/admin/integrations"
      title="Integrations"
      description="Connect third-party webhooks and APIs to automate LMS operations."
    >
      <SkeletonPage>
        <SkeletonCard>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[88px] rounded-xl" />
          ))}
        </SkeletonCard>
      </SkeletonPage>
    </AdminShell>
  );
}
