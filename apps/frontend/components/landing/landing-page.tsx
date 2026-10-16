import type { LandingTheme } from "@/lib/landing-theme";
import { CtaBand } from "./cta-band";
import { Features } from "./features";
import { Hero } from "./hero";
import { LandingFooter } from "./landing-footer";
import { LandingNav } from "./landing-nav";
import { RingBackdrop } from "./ring-backdrop";
import { Tracks } from "./tracks";

/**
 * The public landing page (Figma "Landing page", 13635:4598).
 *
 * The outer element is the theme root: `dark:` utilities apply only beneath a
 * `[data-theme]` element (see `globals.css`), which keeps dark mode to this
 * page. `overflow-x-clip` stops the tilted screenshots and the ring art from
 * ever causing a sideways scroll, without making this a scroll container.
 */
export function LandingPage({ theme }: { theme: LandingTheme }) {
  return (
    <div
      data-theme={theme}
      className="min-h-screen overflow-x-clip bg-white text-gray-900 dark:bg-primary-900 dark:text-white dark:[color-scheme:dark]"
    >
      <div className="relative isolate">
        <RingBackdrop className="-z-10 h-[904px]" />
        <LandingNav theme={theme} />
        <main>
          <Hero />
          <Features />
          <Tracks />
          <CtaBand />
        </main>
      </div>
      <LandingFooter />
    </div>
  );
}
