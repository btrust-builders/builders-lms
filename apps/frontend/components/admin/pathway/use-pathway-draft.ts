"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  getFinishedSlug,
  getServerSnapshot,
  getSnapshot,
  subscribe,
  type PathwayDraft,
} from "@/lib/pathway-draft-store";
import {
  STEP_COMPLETE,
  stepHref,
  type WizardStepKey,
} from "@/components/admin/pathway/wizard-steps";
import { useHydrated } from "@/lib/use-hydrated";

/** Subscribe to the wizard draft. Mirrors `useOnboarding`. */
export function usePathwayDraft(): PathwayDraft {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Keeps a wizard step honest about what has to exist before it can render, and
 * carries the two exits every step shares:
 *
 * - the wizard has already finished — go and look at the pathway it made,
 *   rather than leaving a Back press on a blank form or on a live
 *   duplicate-submit button;
 * - the steps before this one are not complete — go back to the first one.
 *
 * Every step calls this, including Details, so neither exit can be forgotten by
 * a page that opts out.
 *
 * `router.replace`, not `push`: a guard should not leave the step it rejected
 * in history for Back to return to.
 */
export function useStepGuard(step: WizardStepKey) {
  const draft = usePathwayDraft();
  const hydrated = useHydrated();
  const router = useRouter();

  // Read through the same subscription, so finishing re-renders the guard.
  useSyncExternalStore(subscribe, getFinishedSlug, () => null);
  const finished = hydrated ? getFinishedSlug() : null;
  const allowed = STEP_COMPLETE[step](draft);

  useEffect(() => {
    if (!hydrated) return;
    if (finished) {
      router.replace(`/admin/pathways/${finished}`);
      return;
    }
    if (!allowed) router.replace(stepHref("details"));
  }, [hydrated, finished, allowed, router]);

  return { draft, ready: hydrated && allowed && !finished };
}
