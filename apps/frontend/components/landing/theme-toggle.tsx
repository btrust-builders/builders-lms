"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import {
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  type LandingTheme,
} from "@/lib/landing-theme";

const DARK_QUERY = "(prefers-color-scheme: dark)";

const SEGMENT =
  "flex size-8 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * The landing page's sun/moon switch (Figma "dark/light mode toggle",
 * 14792:36657).
 *
 * The highlighted segment is drawn with `dark:` classes, not from state, so it
 * is right before hydration — including in `system`, where only the browser
 * knows the answer. State exists for `aria-pressed` alone.
 *
 * A pick writes the cookie the server reads next time, and flips the theme
 * root's `data-theme` now, so the switch is instant and survives a reload
 * without a flash. The refresh replaces the router's cached render of `/`,
 * which still carries the old theme and would come back on Back/Forward.
 *
 * The icons come in as props, rendered by the server nav: as the page's only
 * client component, this would otherwise ship the icon base and the
 * tailwind-merge behind `cn` to every visitor just to draw two glyphs.
 */
export function ThemeToggle({
  initial,
  lightIcon,
  darkIcon,
}: {
  initial: LandingTheme;
  lightIcon: React.ReactNode;
  darkIcon: React.ReactNode;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const [theme, setTheme] = useState(initial);
  const systemDark = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DARK_QUERY).matches,
    () => false,
  );
  const resolved = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  function choose(next: "light" | "dark") {
    setTheme(next);
    document.cookie = `${THEME_COOKIE}=${next}; path=/; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
    ref.current?.closest("[data-theme]")?.setAttribute("data-theme", next);
    router.refresh();
  }

  return (
    <div
      ref={ref}
      role="group"
      aria-label="Colour theme"
      className="flex items-center gap-2 rounded-full border border-gray-400 bg-white/8 p-1 dark:border-white/30"
    >
      <button
        type="button"
        aria-label="Light"
        aria-pressed={resolved === "light"}
        onClick={() => choose("light")}
        className={`${SEGMENT} bg-secondary-500 text-white dark:bg-transparent dark:text-primary-100`}
      >
        {lightIcon}
      </button>
      <button
        type="button"
        aria-label="Dark"
        aria-pressed={resolved === "dark"}
        onClick={() => choose("dark")}
        // gray-500, not Figma's #b9b9b9: the idle moon is the button's only
        // visible mark, and #b9b9b9 is 2:1 on white (3:1 is the minimum).
        className={`${SEGMENT} text-gray-500 dark:bg-gray-25 dark:text-primary-500`}
      >
        {darkIcon}
      </button>
    </div>
  );
}
