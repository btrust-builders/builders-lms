import { Fragment } from "react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import {
  APPLY_HREF,
  FOOTER_LINKS,
  LEGAL_LINKS,
  SOCIAL_LINKS,
  withHref,
} from "@/lib/landing-links";
import { CONTAINER } from "./container";
import { PillLink } from "./pill-link";

// White, not the page's secondary-500 ring: that blue is ~2:1 against the navy.
const FOCUS =
  "rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`${FOCUS} transition-colors hover:text-white`}>
      {children}
    </Link>
  );
}

/**
 * The landing page's footer (Figma "Footer": 13563:151994 at 1440, 13624:3540
 * at 834, 13635:3564 at 390). The dark frame (13552:144629) is identical, so
 * there are no `dark:` overrides.
 *
 * Only links with an `href` render. The main nav's auto margins centre it
 * between the logo and the socials as Figma's space-between does, even while
 * no social link has a URL; the "x" separators sit only between rendered
 * socials.
 */
export function LandingFooter() {
  const socials = withHref(SOCIAL_LINKS);

  return (
    <footer className="bg-secondary-800 py-20 text-base text-secondary-50">
      <div className={`${CONTAINER} flex flex-col gap-8`}>
        <div className="flex flex-col items-center gap-4 md:flex-row md:items-end md:justify-between">
          <p className="font-display text-display-sm font-medium text-gray-25 md:text-display-xl md:font-normal">
            Join Btrust today.
          </p>
          <PillLink href={APPLY_HREF} tone="light">
            Apply now
          </PillLink>
        </div>

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-start md:justify-between md:gap-4 xl:items-center">
          <Link href="/" aria-label="Btrust Builders home" className={`${FOCUS} shrink-0`}>
            <Logo tone="light" className="h-12 w-[108px]" />
          </Link>

          <nav aria-label="Footer" className="md:mx-auto">
            <ul className="flex flex-col gap-2 md:gap-4 xl:flex-row">
              {withHref(FOOTER_LINKS).map((link) => (
                <li key={link.label} className="whitespace-nowrap">
                  <FooterLink href={link.href}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>

          {socials.length > 0 && (
            <ul aria-label="Social media" className="flex gap-4 whitespace-nowrap">
              {socials.map((link, i) => (
                <Fragment key={link.label}>
                  {i > 0 && (
                    <li aria-hidden="true">
                      x
                    </li>
                  )}
                  <li>
                    <FooterLink href={link.href}>{link.label}</FooterLink>
                  </li>
                </Fragment>
              ))}
            </ul>
          )}
        </div>

        <hr className="w-full border-gray-600" />

        <div className="flex flex-col items-center gap-6 md:flex-row md:items-end md:justify-between">
          <nav aria-label="Legal">
            <ul className="flex flex-wrap justify-center gap-4">
              {withHref(LEGAL_LINKS).map((link) => (
                <li key={link.label} className="whitespace-nowrap">
                  <FooterLink href={link.href}>{link.label}</FooterLink>
                </li>
              ))}
            </ul>
          </nav>
          <p className="text-center md:ml-auto">
            © {new Date().getFullYear()} All rights reserved. Btrust
          </p>
        </div>
      </div>
    </footer>
  );
}
