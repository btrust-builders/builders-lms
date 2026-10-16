import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Menu01, Moon, Sun } from "@/components/icons";
import {
  APPLY_HREF,
  LOGIN_HREF,
  NAV_LINKS,
  withHref,
} from "@/lib/landing-links";
import type { LandingTheme } from "@/lib/landing-theme";
import { cn } from "@/lib/utils";
import { CONTAINER } from "./container";
import { PillLink } from "./pill-link";
import { ThemeToggle } from "./theme-toggle";

const MENU_ID = "landing-menu";

const LOGO_SIZE = "h-[25px] w-14 md:h-12 md:w-27";

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500";

/** Figma "nav button" (14307:10791); `current` is the selected Home variant (14312:11142). */
const pill = (current: boolean) =>
  cn(
    "inline-flex h-12 min-w-[104px] items-center justify-center rounded-full bg-[rgba(196,196,196,0.1)] px-4 text-sm whitespace-nowrap text-primary-400 transition-colors hover:bg-[rgba(196,196,196,0.2)] dark:text-primary-50",
    FOCUS,
    current ? "border border-secondary-500 font-semibold" : "border-[0.5px] border-gray-400",
  );

/** Home, then every nav link that has somewhere to go. */
function NavItems({ itemClassName }: { itemClassName?: string }) {
  return (
    <>
      <li>
        <Link href="/" aria-current="page" className={cn(pill(true), itemClassName)}>
          Home
        </Link>
      </li>
      {withHref(NAV_LINKS).map((link) => (
        <li key={link.label}>
          <Link href={link.href} className={cn(pill(false), itemClassName)}>
            {link.label}
          </Link>
        </li>
      ))}
    </>
  );
}

/**
 * The landing page header (Figma "Nav Bar": 13553:147873 at 1440, 13608:3000
 * at 834, 13624:4676 at 390). From xl it is logo, pill links, theme toggle and
 * Apply now; below xl the links fold into a menu.
 *
 * Figma does not draw the open menu. It is a native popover, so Esc,
 * light-dismiss, `aria-expanded` on the button and top-layer stacking come
 * from the browser and this stays a server component.
 */
export function LandingNav({ theme }: { theme: LandingTheme }) {
  return (
    <header className={cn(CONTAINER, "flex items-center justify-between py-4 xl:pt-9 xl:pb-0")}>
      <Link href="/" className={cn("shrink-0 rounded-sm", FOCUS)}>
        <Logo className={cn(LOGO_SIZE, "dark:hidden")} />
        <Logo tone="light" className={cn(LOGO_SIZE, "hidden dark:block")} />
      </Link>

      <nav aria-label="Main" className="hidden xl:block">
        <ul className="flex items-center gap-4">
          <NavItems />
        </ul>
      </nav>

      <div className="flex items-center gap-6">
        <ThemeToggle initial={theme} lightIcon={<Sun />} darkIcon={<Moon />} />
        <PillLink href={APPLY_HREF} tone="solid" className="hidden xl:inline-flex">
          Apply now
        </PillLink>
        {/* -m-2 p-2: a 40px tap target around Figma's bare 24px icon, without moving it. */}
        <button
          type="button"
          popoverTarget={MENU_ID}
          aria-label="Menu"
          className={cn("-m-2 rounded-full p-2 text-gray-900 xl:hidden dark:text-white", FOCUS)}
        >
          <Menu01 />
        </button>

        {/* No display utility on the popover itself: one would override the UA's
            `:not(:popover-open) { display: none }` and pin the menu open. */}
        <div
          id={MENU_ID}
          popover="auto"
          className="fixed inset-x-4 top-[72px] bottom-auto m-0 h-auto max-h-[calc(100dvh-88px)] w-auto overflow-auto rounded-3xl border border-gray-200 bg-white p-4 text-gray-900 shadow-lg backdrop:bg-primary-900/20 md:inset-x-14 md:top-20 md:max-h-[calc(100dvh-96px)] xl:hidden dark:border-primary-600 dark:bg-primary-900 dark:text-white"
        >
          <nav aria-label="Main">
            <ul className="flex flex-col gap-2">
              <NavItems itemClassName="flex w-full justify-start text-base" />
            </ul>
          </nav>
          {/* `grow` keeps each pill's content width as its basis, so the pair
              sits side by side at 390 (as the hero's do) and stacks below that. */}
          <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-200 pt-4 dark:border-primary-600">
            <PillLink href={LOGIN_HREF} tone="outline" className="grow">
              Log In
            </PillLink>
            <PillLink href={APPLY_HREF} tone="solid" className="grow">
              Apply now
            </PillLink>
          </div>
        </div>
      </div>
    </header>
  );
}
