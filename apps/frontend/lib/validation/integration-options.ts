/**
 * Integration constants and narrowing helpers.
 *
 * NOTHING HERE MAY IMPORT ZOD — the same rule as `./admin-options`,
 * `./cohort-options`, `./group-options`, `./event-options` and
 * `./analytics-options`. The connect dialog is a client component and needs
 * this vocabulary; `./integrations.ts` is the half with the schema.
 */

/**
 * The six providers the band draws, in the order it draws them.
 *
 * Closed set: there is no "Add integrations" destination anywhere in the file,
 * so nothing can extend this at runtime and the slug union is exhaustive. The
 * same slugs are rows of `integration_providers` in the backend.
 */
export const PROVIDER_SLUGS = [
  "homerun",
  "discord",
  "github",
  "google-calendar",
  "google-meet",
  "zoom",
] as const;

export type ProviderSlug = (typeof PROVIDER_SLUGS)[number];

/**
 * How a provider is connected, and why this is a field rather than one flow.
 *
 * The comp draws ONE connect modal — an "API Key / Webhook" text field, on the
 * Homerun card. That affordance is simply wrong for the other five: Discord,
 * GitHub, Google Calendar, Google Meet and Zoom all connect by an OAuth
 * redirect, where there is no key to paste. Either five modals are missing from
 * the file or the one that exists was meant to be generic; the designer has
 * been asked. Until then each provider says which flow it wants, and the dialog
 * renders the matching one.
 */
export type ConnectMethod = "api-key" | "oauth";

/**
 * What can happen to an integration — mirrors `integration_events_action_valid`
 * in the backend, and widens with it when imports and syncs exist.
 */
export const INTEGRATION_ACTIONS = ["connected", "disconnected"] as const;
export type IntegrationAction = (typeof INTEGRATION_ACTIONS)[number];

export const MAX_API_KEY_CHARS = 200;

/* --------------------------------- Focus ---------------------------------- */

/**
 * Ids for restoring focus after a connect or disconnect — the vocabulary half.
 * The restore itself is `restoreFocus` in `lib/focus.ts`, because a
 * `requestAnimationFrame` touching `document` is neither a constant nor a
 * narrowing helper and does not belong in this module. Same division as
 * `eventOpenerId` / `dayOpenerId` in `lib/event-display.ts`.
 *
 * Connecting REPLACES the trigger — the Connect button is gone and Disconnect
 * stands where it was — so the opener id alone is not enough and the card is
 * the stable fallback. It is also the right target: it is what just changed.
 */
export const integrationTriggerId = (slug: ProviderSlug, action: "connect" | "disconnect") =>
  `${action}-${slug}`;

export const integrationCardId = (slug: ProviderSlug) => `integration-${slug}`;
