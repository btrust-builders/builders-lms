import type { Integration } from "@/lib/types/integrations";
import { PROVIDER_SLUGS, type ProviderSlug } from "@/lib/validation/integration-options";

/**
 * MOCK DATA for the Integrations screen. None of this is real, and this module
 * is the one in the app where that sentence carries the most weight.
 *
 * Every other fixture module stands in for data we would fetch about
 * OURSELVES — learners, cohorts, notices. "Connected" is a claim about somebody
 * else's system, and nothing here can make it true:
 *
 *   - `apps/backend/src/handlers/oauth.rs` runs a real authorization-code +
 *     PKCE flow for Google, GitHub and Discord, but it is LOGIN-only. It stores
 *     `provider` + `provider_account_id` in `oauth_accounts` and throws the
 *     access token away after reading the profile. There is no token to reuse.
 *   - Discord's scopes are `identify email`. No `guilds`, no `bot`, no
 *     `webhook.incoming` — the app could not create a channel if it tried.
 *   - There is no `integrations` table, no organisation concept, and the word
 *     "webhook" appears nowhere else in this repo.
 *
 * So connecting here flips a boolean in process memory and reveals seeded rows.
 * It is a faithful rendering of the screen and it is NOT an integration. When
 * there is a backend:
 *
 *     const list = integrations();                            // today
 *     const list = await serverFetch<Integration[]>(          // later
 *       `/admin/integrations`, { token });
 *
 * Same caveats as every other fixture module: process memory, resets on
 * restart, an HMR reload drops whatever was just connected (lesson 49).
 *
 * `settings` and `activity` are seeded on every provider up front, including
 * the disconnected ones, so connecting REVEALS them rather than inventing them
 * at mutation time. That is what keeps "connect → disconnect → reconnect"
 * showing the same rows instead of drifting.
 */

const LOGO_DIR = "/brand/integrations/";

/**
 * Keyed by slug and checked with `satisfies`, so a provider with no seed is a
 * compile error at the exact key and a duplicate is syntactically impossible.
 * A length check could not do either — it passes when one slug has two seeds
 * and another has none, which is the very typo it would exist to catch.
 *
 * Draw order is NOT here: it comes from `PROVIDER_SLUGS`, the module that
 * already claims to define it.
 */
const SEEDS = {
  homerun: {
    name: "Homerun",
    description: "Legacy platform migration & data import",
    logo: "homerun.png",
    connectMethod: "api-key",
    settings: [
      { label: "Migration mode", value: "Incremental" },
      { label: "Auto import", value: "On" },
      { label: "Notify on error", value: "On" },
    ],
    // The only amber row on the board, and the only provider that genuinely
    // imports anything — which is why the comp's "IMPORT LOGS" heading is
    // right here and wrong on the other five.
    activity: [
      { id: "hr1", message: "Imported 128 learners", level: "success" },
      { id: "hr2", message: "3 records skipped (duplicates)", level: "warning" },
      { id: "hr3", message: "Cohort mapping updated", level: "success" },
    ],
  },
  discord: {
    name: "Discord",
    description: "Community & homegroup channels",
    logo: "discord.svg",
    connectMethod: "oauth",
    settings: [
      { label: "Channel creation", value: "Auto per homegroup" },
      { label: "Naming rule", value: "#{cohort}-{group}" },
      // The comp's third row reads `Settings name → On`, which is a component
      // placeholder left in a real settings list. Replaced; raised.
      { label: "Archive on completion", value: "On" },
    ],
    activity: [
      { id: "dc1", message: "Created #bd14-hg4", level: "success" },
      { id: "dc2", message: "Synced 42 members", level: "success" },
      { id: "dc3", message: "Archived #mb11 channels", level: "success" },
    ],
  },
  github: {
    name: "GitHub",
    description: "Exercise repositories & submissions",
    logo: "github.svg",
    connectMethod: "oauth",
    settings: [
      { label: "Submission mode", value: "Pull-request" },
      { label: "Auto-grade", value: "Off" },
      // The comp capitalises it; git's default branch is lowercase.
      { label: "Default branch", value: "main" },
    ],
    // Empty on purpose — the comp draws "No activity yet" here, and that empty
    // state has to stay reachable without editing this file.
    activity: [],
  },
  "google-calendar": {
    name: "Google Calendar",
    description: "Two-way sync for the cohort event calendar",
    logo: "google-calendar.svg",
    connectMethod: "oauth",
    settings: [
      { label: "Sync direction", value: "Two-way sync" },
      { label: "Default calendar", value: "btrustbuilders@gmail.com" },
      { label: "Reminders", value: "On" },
    ],
    activity: [
      { id: "gc1", message: "Synced 7 events to Calendar", level: "success" },
      { id: "gc2", message: "Event updated: Demo Day", level: "success" },
      { id: "gc3", message: "Reminder sent", level: "success" },
    ],
  },
  "google-meet": {
    name: "Google Meet",
    description: "Auto-generate meeting links for events & office hours",
    logo: "google-meet.svg",
    connectMethod: "oauth",
    settings: [
      { label: "Auto-create links", value: "On" },
      { label: "Default duration", value: "60 mins" },
      { label: "Recording", value: "Off" },
    ],
    activity: [],
  },
  zoom: {
    name: "Zoom",
    description: "Meeting links for live sessions and guest lectures",
    logo: "zoom.svg",
    connectMethod: "oauth",
    settings: [
      { label: "Account", value: "btrustbuilders@gmail.com" },
      { label: "Auto-create links", value: "On" },
      { label: "Waiting room", value: "On" },
    ],
    activity: [],
  },
} satisfies Record<
  ProviderSlug,
  Omit<Integration, "slug" | "logoUrl" | "connected"> & { logo: string }
>;

/** Every provider starts disconnected — stated once, here. */
const store: Integration[] = PROVIDER_SLUGS.map((slug) => {
  const { logo, ...seed } = SEEDS[slug];
  return { slug, ...seed, logoUrl: `${LOGO_DIR}${logo}`, connected: false };
});

/* ------------------------------- Read path -------------------------------- */

/** Every provider, in the order the comp draws them. */
export const integrations = (): Integration[] => store;

export const getIntegration = (slug: ProviderSlug): Integration | null =>
  store.find((i) => i.slug === slug) ?? null;

/* -------------------------------- Mutators -------------------------------- */

/**
 * No `MAX_FIXTURES` cap here, unlike every other fixture module: the provider
 * list is closed and nothing can append to it, so the array cannot grow.
 *
 * These take the row the action already looked up rather than a slug, so the
 * store is searched once per request and the "is it already in that state?"
 * rule lives in exactly one place. Under a real backend that is one call, not
 * a GET followed by a POST with a window between them.
 */
export const setConnected = (integration: Integration, connected: boolean) => {
  integration.connected = connected;
};
