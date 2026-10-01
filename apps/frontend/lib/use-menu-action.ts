"use client";

import { useState, useTransition } from "react";
import type { ActionState } from "@/lib/types/action-state";

/**
 * Run a mutating action from a dropdown menu and keep whatever it says went
 * wrong.
 *
 * Menu actions used to be `start(() => action())` — fire and forget — which
 * was honest while every one wrote to a fixture and could not fail. They are
 * network calls now, so a failure would otherwise close the menu, leave the
 * row untouched and explain nothing.
 *
 * Here rather than in either menu because both of them need it, and the two
 * copies written in one sitting had already drifted in their alert styling.
 * Follows the `lib/use-hydrated.ts` convention for a shared hook.
 *
 * There is no toast system in this app and adding one is a bigger decision
 * than this; the caller renders the message beside its own trigger.
 */
export function useMenuAction() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (action: () => Promise<ActionState>) => () =>
    start(async () => setError((await action())?.error ?? null));

  return { pending, error, run };
}
