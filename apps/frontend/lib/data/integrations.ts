import type { ConnectMethod, ProviderSlug } from "@/lib/validation/integration-options";

/**
 * The provider catalogue: what each card draws that is presentation, not
 * state — the name, the line under it, the logo and which connect flow the
 * dialog renders. Connection state and activity come from `GET /integrations`
 * and are joined on in `lib/api/integrations.ts`.
 *
 * The slugs are also rows of `integration_providers`, which both backend
 * tables reference; adding a provider is a row there and an entry here.
 *
 * Keyed by slug and checked with `satisfies`, so a provider with no entry is
 * a compile error at the exact key. Draw order is `PROVIDER_SLUGS`.
 */
export interface ProviderEntry {
  name: string;
  description: string;
  /** A committed file under `public/brand/integrations/`. */
  logoUrl: string;
  connectMethod: ConnectMethod;
  /**
   * What the OAuth confirm says a full integration will need. INVENTED, and
   * deliberately modest: the app holds none of these grants — connecting
   * records the link and contacts no one — and the confirm says so.
   */
  scopes: readonly string[];
}

const LOGO_DIR = "/brand/integrations/";

export const PROVIDERS = {
  homerun: {
    name: "Homerun",
    description: "Legacy platform migration & data import",
    logoUrl: `${LOGO_DIR}homerun.png`,
    connectMethod: "api-key",
    scopes: [],
  },
  discord: {
    name: "Discord",
    description: "Community & homegroup channels",
    logoUrl: `${LOGO_DIR}discord.svg`,
    connectMethod: "oauth",
    scopes: ["Manage channels", "Read server members"],
  },
  github: {
    name: "GitHub",
    description: "Exercise repositories & submissions",
    logoUrl: `${LOGO_DIR}github.svg`,
    connectMethod: "oauth",
    scopes: ["Read repositories", "Read pull requests"],
  },
  "google-calendar": {
    name: "Google Calendar",
    description: "Two-way sync for the cohort event calendar",
    logoUrl: `${LOGO_DIR}google-calendar.svg`,
    connectMethod: "oauth",
    scopes: ["Read and write calendar events"],
  },
  "google-meet": {
    name: "Google Meet",
    description: "Auto-generate meeting links for events & office hours",
    logoUrl: `${LOGO_DIR}google-meet.svg`,
    connectMethod: "oauth",
    scopes: ["Create meeting links"],
  },
  zoom: {
    name: "Zoom",
    description: "Meeting links for live sessions and guest lectures",
    logoUrl: `${LOGO_DIR}zoom.svg`,
    connectMethod: "oauth",
    scopes: ["Create and manage meetings"],
  },
} satisfies Record<ProviderSlug, ProviderEntry>;
