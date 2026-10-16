/**
 * Where the landing page's links go. Most targets are pages outside the app,
 * so they are external URLs; an entry without an `href` is not rendered at
 * all, rather than drawn as a dead `#` link. Fill one in and it appears.
 *
 * Apply is the exception: it is the page's primary call to action, so it
 * always has a target — the program site, until the real application URL is
 * known.
 */
interface LandingLink {
  label: string;
  href?: string;
}

export const APPLY_HREF = "https://www.btrust.tech/builders";
export const LOGIN_HREF = "/login";

/** The header's pill row, after Home. */
export const NAV_LINKS: LandingLink[] = [
  { label: "Apply", href: APPLY_HREF },
  { label: "Fellowship" },
  { label: "About" },
  { label: "Resources Hub" },
];

/** The footer's main row. */
export const FOOTER_LINKS: LandingLink[] = [
  { label: "About" },
  { label: "Pathways" },
  { label: "Fellowship" },
  { label: "Resource hub" },
  { label: "Apply", href: APPLY_HREF },
  { label: "Login", href: LOGIN_HREF },
  { label: "GitHub" },
  { label: "Discord" },
  { label: "Privacy Policy", href: "/privacy" },
];

export const SOCIAL_LINKS: LandingLink[] = [
  { label: "LinkedIn" },
  { label: "X" },
  { label: "YouTube" },
];

/** The footer's bottom row. */
export const LEGAL_LINKS: LandingLink[] = [
  { label: "Terms", href: "/terms" },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Contact us" },
];

/** The links that have somewhere to go, typed so callers need no `!`. */
export function withHref(links: LandingLink[]) {
  return links.filter((link): link is Required<LandingLink> => Boolean(link.href));
}
