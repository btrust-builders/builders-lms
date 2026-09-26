import type { ConnectMethod, ProviderSlug } from "@/lib/validation/integration-options";

/**
 * Shapes for the Integrations screen, written as the API responses they will
 * become. Kept out of `lib/mock/integrations.ts` so the fixtures stay deletable
 * in one commit, matching `lib/types/cohorts.ts`.
 */

/** One `label → value` row of a connected integration's SETTINGS column. */
export interface IntegrationSetting {
  label: string;
  value: string;
}

/**
 * One row of the activity column.
 *
 * `level` has two members because the comp draws two dots — Green/600 for a
 * success and Yellow/600 for a warning. There is no red dot anywhere in the
 * band, so there is no `error` member to render.
 */
export interface ActivityEntry {
  id: string;
  message: string;
  level: "success" | "warning";
}

/**
 * One third-party provider.
 *
 * `connected` is a BOOLEAN, not a status union. The comp draws exactly two
 * pills — "Not connected" and "Connected" — and no Error, Expired, Syncing or
 * Pending state is DRAWN anywhere in the file. Real integrations of course
 * expire and error; the point is only that nothing here can produce those
 * states or render them, and a union whose extra members no screen shows is
 * the mistake `Notice.age` made in a different costume.
 *
 * `settings` and `activity` are SEEDED, never derived — nothing in this app
 * produces them and nothing could. See the fixture's docblock.
 */
export interface Integration {
  slug: ProviderSlug;
  name: string;
  description: string;
  /** A committed file under `public/brand/integrations/`. */
  logoUrl: string;
  connectMethod: ConnectMethod;
  connected: boolean;
  settings: IntegrationSetting[];
  activity: ActivityEntry[];
}
