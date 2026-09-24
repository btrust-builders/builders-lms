"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  getServerSnapshot,
  getSnapshot,
  subscribe,
  updateDraft,
  type OnboardingData,
} from "@/lib/onboarding-store";

const noopSubscribe = () => () => {};

/**
 * False during SSR and the hydration render, true afterwards. Use it to gate
 * anything browser-only (sessionStorage, Intl) so the two renders agree.
 */
function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function useOnboarding() {
  const data = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  // `updateDraft` is a module-level function and already referentially stable,
  // so it needs no useCallback.
  return { data, update: updateDraft, hydrated: useHydrated() };
}

/**
 * Send the visitor back to an earlier step if they deep-linked past it.
 * Returns false until it is safe to render.
 */
export function useStepGuard(
  requiredFields: readonly (keyof OnboardingData)[],
  fallbackHref: string,
) {
  const { data, hydrated } = useOnboarding();
  const router = useRouter();
  const satisfied = requiredFields.every((field) => Boolean(data[field]));

  useEffect(() => {
    if (hydrated && !satisfied) router.replace(fallbackHref);
  }, [hydrated, satisfied, router, fallbackHref]);

  return hydrated && satisfied;
}
