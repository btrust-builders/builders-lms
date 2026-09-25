"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False during SSR and the hydration pass, true afterwards.
 *
 * The SSR-safe gate for anything that reads a browser-only source — `Intl`,
 * sessionStorage, a module-level client store. Written as a `useSyncExternalStore`
 * rather than an effect so it cannot schedule an extra render pass.
 *
 * Effects that redirect must wait on this, or they fire on the first paint when
 * every client store still looks empty.
 */
export function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
