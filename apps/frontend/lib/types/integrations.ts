import type { ProviderEntry } from "@/lib/data/integrations";
import type { ProviderSlug } from "@/lib/validation/integration-options";

/**
 * Shapes for the Integrations screen: the catalogue entry (`lib/data`) joined
 * to the state `GET /integrations` returns, in `lib/api/integrations.ts`.
 */

/**
 * One row of the activity column — an `integration_events` row, worded.
 *
 * `level` has two members because the comp draws two dots — Green/600 for a
 * success and Yellow/600 for a warning: connected and disconnected. There is
 * no red dot anywhere in the band, so there is no `error` member to render.
 */
export interface ActivityEntry {
  id: string;
  message: string;
  level: "success" | "warning";
}

/**
 * One provider card: its catalogue entry and what the database knows. No
 * settings: nothing is configurable yet, and the card says so rather than
 * listing values nothing acts on.
 */
export interface Integration extends ProviderEntry {
  slug: ProviderSlug;
  connected: boolean;
  /** Newest first, at most three — a connected card's first is its connect. */
  activity: ActivityEntry[];
}
