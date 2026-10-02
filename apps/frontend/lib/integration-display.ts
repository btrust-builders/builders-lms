import { relativeAge } from "@/lib/admin-display";
import type { ActivityEntry } from "@/lib/types/integrations";
import type { IntegrationAction } from "@/lib/validation/integration-options";

/**
 * How an integration event reads on the card. Pure — the shape of
 * `lib/event-display.ts`.
 *
 * Keyed by action, so a new member of `INTEGRATION_ACTIONS` is a compile error
 * here until it has words and a dot — rather than, as a ternary would have
 * it, every import reading "Disconnected".
 */
const ACTIVITY: Record<IntegrationAction, { verb: string; level: ActivityEntry["level"] }> = {
  connected: { verb: "Connected", level: "success" },
  disconnected: { verb: "Disconnected", level: "warning" },
};

/** "Connected by Ada Admin · 2 days ago"; no "by" when the account is gone. */
export function activityEntry(
  id: string,
  action: IntegrationAction,
  actor: string,
  at: string,
): ActivityEntry {
  const { verb, level } = ACTIVITY[action];
  return { id, level, message: `${verb}${actor ? ` by ${actor}` : ""} · ${relativeAge(at)}` };
}
