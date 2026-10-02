import { AdminShell } from "@/components/admin/admin-shell";
import { IntegrationCard } from "@/components/admin/integrations/integration-card";
import { AlertTriangle, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listIntegrations } from "@/lib/api/integrations";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Integrations" };

/**
 * Integrations — Figma 12489:72992 (Not connected), 12489:73197 (Connected)
 * and 12489:73054 (the connect modal over the first).
 *
 * Those three frames are three STATES, not three routes: one page, one card
 * per provider, and each card renders whichever state its own `connected` flag
 * says. No tabs, no pagination, no query params.
 *
 * The comp draws the page subtitle in Gray/900, where every other supporting
 * line in the admin is Gray/500. Taken as a slip and left to `AdminTopbar`'s
 * own treatment.
 *
 * WHAT "CONNECTED" MEANS HERE: a recorded connection, from
 * `GET /integrations` — when, by whom, and a log of connects and disconnects.
 * No third party is contacted and no credential is stored; real OAuth per
 * provider is its own slice.
 *
 * "Add integrations" is drawn and disabled: no catalogue or picker screen
 * exists anywhere in the band, and the provider list is a closed set.
 */
export default async function AdminIntegrationsPage() {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  // Concurrent, with its own `.catch`: a failure is an inline error, never six
  // confident "Not connected" cards over an outage.
  const [, providers] = await Promise.all([
    requireAdmin(),
    listIntegrations().catch(() => null),
  ]);

  return (
    <AdminShell
      pathname="/admin/integrations"
      title="Integrations"
      description="Connect third-party webhooks and APIs to automate LMS operations."
    >
      <Card className="flex flex-col gap-4 p-6">
        <CardHeader
          title="Third Party Integrations"
          divider
          actions={
            <Button variant="secondary" size="md" disabled className="gap-2">
              <Plus className="size-5" />
              Add integrations
            </Button>
          }
        />
        {providers === null ? (
          <EmptyState
            icon={AlertTriangle}
            message="Could not load integrations. Refresh to try again."
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {providers.map((integration) => (
              <IntegrationCard key={integration.slug} integration={integration} />
            ))}
          </ul>
        )}
      </Card>
    </AdminShell>
  );
}
