"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** The longest `setTimeout` takes (~24.8 days); a longer one fires at once. */
const MAX_DELAY = 2 ** 31 - 1;

/**
 * Re-renders the page from the server `ms` after it was rendered — for a
 * server-rendered page whose state turns at a known instant, such as a live
 * session's details page when the session starts (its register opens) and
 * when it ends (`sessionTurnsAt`).
 *
 * `ms` comes from the server (the instant minus the render's `now`), so the
 * viewer's clock does not matter. The page renders a new `ms` on every render,
 * so if the API still says "not yet" (its clock a little behind), the refresh
 * itself re-arms the timer. A second's margin keeps that rare.
 */
export function RefreshAfter({ ms }: { ms: number }) {
  const router = useRouter();
  useEffect(() => {
    const delay = Math.max(ms, 0) + 1000;
    if (delay > MAX_DELAY) return;
    const timer = setTimeout(() => router.refresh(), delay);
    return () => clearTimeout(timer);
  }, [ms, router]);
  return null;
}
