"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** The longest `setTimeout` takes (~24.8 days); a longer one fires at once. */
const MAX_DELAY = 2 ** 31 - 1;
/** Past the instant, so the server is past it too. */
const MARGIN = 1000;

/**
 * Re-renders the page from the server at `at` — for a server-rendered page
 * whose state turns at a known instant, such as a live session's details page
 * when the session starts (its register opens) and ends (`sessionTurnsAt`).
 *
 * Aimed at the instant, never at a delay fixed when the page was rendered, so
 * neither a late mount (slow hydration, a page restored by Back) nor a
 * sleeping laptop makes it late:
 * - on mount it takes the earlier of the device's countdown and the server's
 *   (`at` − `renderedAt`): an old render or a slow device clock can each only
 *   make it early, never late, and early just re-arms; already past means
 *   refresh now;
 * - after a refresh it asked for, the render is fresh, so it counts the
 *   server's way (`at` − `renderedAt`): a device clock running ahead then
 *   waits for the server instead of refreshing in a loop;
 * - when the tab is shown again (after sleep, timers do not count) it
 *   refreshes if the instant has passed;
 * - a wait past `setTimeout`'s limit refreshes at the limit and re-arms.
 *
 * `renderedAt` is the server's `now` for this render: new on every render, so
 * each refresh re-arms the timer.
 */
export function RefreshAt({ at, renderedAt }: { at: string; renderedAt: number }) {
  const router = useRouter();
  const asked = useRef(false);

  useEffect(() => {
    const target = Date.parse(at);
    const refresh = () => {
      asked.current = true;
      router.refresh();
    };
    const serverLeft = target - renderedAt;
    // After its own refresh the render is fresh: the server's count alone. On
    // mount the render may be old and the device clock may be off: the earlier
    // of the two, since an early refresh only re-arms and a late one is the bug.
    const wait = asked.current ? serverLeft : Math.min(serverLeft, target - Date.now());
    const timer = setTimeout(refresh, Math.min(Math.max(wait, 0) + MARGIN, MAX_DELAY));
    const onShow = () => {
      if (document.visibilityState === "visible" && Date.now() >= target + MARGIN) refresh();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [at, renderedAt, router]);

  return null;
}
