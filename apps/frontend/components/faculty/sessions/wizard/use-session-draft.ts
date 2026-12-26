"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cohortSchedulingAction } from "@/app/actions/faculty";
import { useDraftOwner } from "@/components/faculty/sessions/wizard/draft-owner";
import {
  STEP_COMPLETE,
  stepHref,
  type SessionStepKey,
} from "@/components/faculty/sessions/wizard/wizard-steps";
import { sessionHref } from "@/lib/live-session-display";
import {
  claimDraft,
  getFinishedId,
  getServerSnapshot,
  getSnapshot,
  schedulingOptions,
  subscribe,
  type SessionDraft,
} from "@/lib/session-draft-store";
import { useHydrated } from "@/lib/use-hydrated";
import type { SchedulingOptionsResponse } from "@builders-lms/api-types";

/** Subscribe to the wizard draft. */
export function useSessionDraft(): SessionDraft {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * A step's guard, as Create Pathway's: once the wizard has scheduled its
 * session every step goes to that session (a Back press out of the success
 * screen must not land on a live Publish button), and a step whose earlier
 * steps are incomplete goes back to Details. `replace`, so the rejected step
 * is not left in history.
 *
 * Nothing renders until the draft is the signed-in account's: an unowned one
 * is claimed, someone else's is replaced unseen (`claimDraft`).
 */
export function useStepGuard(step: SessionStepKey) {
  const draft = useSessionDraft();
  const hydrated = useHydrated();
  const router = useRouter();
  const owner = useDraftOwner();
  // `null` on the server and through hydration, like every client store here.
  const finished = useSyncExternalStore(subscribe, getFinishedId, () => null);
  const mine = draft.owner === owner && draft.submissionKey !== "";
  const allowed = STEP_COMPLETE[step](draft);

  useEffect(() => {
    if (!hydrated) return;
    if (!mine) {
      claimDraft(owner);
      return;
    }
    if (finished) {
      router.replace(sessionHref(finished));
      return;
    }
    if (!allowed) router.replace(stepHref("details"));
  }, [hydrated, mine, owner, finished, allowed, router]);

  return { draft, ready: hydrated && mine && allowed && !finished };
}

/**
 * The cohort's learners, Active faculty and homegroups, for the steps that
 * choose among them — one request per cohort per wizard run. `undefined`
 * while loading; `null` when they could not be read (the step says so rather
 * than offering an empty list).
 */
export function useSchedulingOptions(cohort: string) {
  const [loaded, setLoaded] = useState<{
    cohort: string;
    options: SchedulingOptionsResponse | null;
  } | null>(null);

  useEffect(() => {
    if (cohort === "") return;
    let live = true;
    schedulingOptions(cohort, cohortSchedulingAction).then((options) => {
      if (live) setLoaded({ cohort, options });
    });
    return () => {
      live = false;
    };
  }, [cohort]);

  return loaded?.cohort === cohort ? loaded.options : undefined;
}
