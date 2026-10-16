/**
 * The landing page's light/dark choice, kept in a cookie rather than
 * localStorage so the server can render the right `data-theme` up front: no
 * flash on load, no inline script, no hydration mismatch. A display
 * preference, not a credential — set from the client.
 *
 * No cookie means `system`: the page follows `prefers-color-scheme` until the
 * visitor picks a side.
 */
export const THEME_COOKIE = "landing-theme";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export type LandingTheme = "light" | "dark" | "system";

export function parseTheme(value: string | undefined): LandingTheme {
  return value === "light" || value === "dark" ? value : "system";
}
