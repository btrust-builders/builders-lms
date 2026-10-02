import "server-only";
import { cache } from "react";
import { serverFetch } from "@/lib/api-client";
import { narrowed, narrowedList } from "@/lib/api/narrowed";
import { getAuthCookie } from "@/lib/auth";
import { PROVIDERS } from "@/lib/data/integrations";
import { activityEntry } from "@/lib/integration-display";
import type { Integration } from "@/lib/types/integrations";
import { INTEGRATION_ACTIONS, PROVIDER_SLUGS } from "@/lib/validation/integration-options";
import type { IntegrationResponse } from "@builders-lms/api-types";

/**
 * Integrations, from the backend — which providers are connected and what
 * happened to each — joined onto the catalogue in `lib/data`.
 *
 * Connecting records the connection and nothing else: no third party is
 * contacted and no credential is stored. Real OAuth is its own slice.
 */

/**
 * Every provider, in draw order. One the backend did not return draws as
 * disconnected; one the catalogue does not know is logged — the provider
 * table and `PROVIDER_SLUGS` have drifted — and not drawn.
 */
export const listIntegrations = cache(async function listIntegrations(): Promise<Integration[]> {
  const rows = await serverFetch<IntegrationResponse[]>("/integrations", {
    token: await getAuthCookie(),
  });
  narrowedList("integration", "list", "provider", rows.map((row) => row.provider), PROVIDER_SLUGS);
  const bySlug = new Map(rows.map((row) => [row.provider, row]));

  return PROVIDER_SLUGS.map((slug) => {
    const row = bySlug.get(slug);
    return {
      slug,
      ...PROVIDERS[slug],
      connected: row?.connected ?? false,
      activity: (row?.activity ?? []).map((event) =>
        activityEntry(
          event.id,
          narrowed("integration-event", event.id, "action", event.action, INTEGRATION_ACTIONS, "connected"),
          event.actor,
          event.createdAt,
        ),
      ),
    };
  });
});
