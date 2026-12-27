"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { cohortSchedulingAction } from "@/app/actions/faculty";
import { useDraftOwner } from "@/components/faculty/sessions/wizard/draft-owner";
import {
  SESSION_WIZARD_BASE,
  STEP_COMPLETE,
  stepHref,
  type SessionStepKey,
} from "@/components/faculty/sessions/wizard/wizard-steps";
import { sessionHref } from "@/lib/live-session-display";
import {
  claimDraft,
  getFinishedId,
  getPublishing,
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

/** A publish is on its way (`publishDraft`); `false` on the server. */
export function usePublishing(): boolean {
  return useSyncExternalStore(subscribe, getPublishing, () => false);
}

/** The success screen for the session the draft published. */
const doneHref = (id: string) => `${SESSION_WIZARD_BASE}/done?id=${encodeURIComponent(id)}`;

/**
 * A step's guard, as Create Pathway's: once the wizard has scheduled its
 * session every step goes to that session (a Back press out of the success
 * screen must not land on a live Publish button), and a step whose earlier
 * steps are incomplete goes back to Details. `replace`, so the rejected step
 * is not left in history.
 *
 * Publishing owns the wizard: while it is on its way every step goes back to
 * Review, where it shows; once the API has answered, every step goes to the
 * success screen, which closes the draft — so a receipt that landed while the
 * faculty member was elsewhere is still shown, and the draft cannot be
 * cancelled or published again underneath it.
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
  const publishing = usePublishing();
  const mine = draft.owner === owner && draft.submissionKey !== "";
  const allowed = STEP_COMPLETE[step](draft);
  const held = publishing && step !== "review";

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
    if (draft.publishedId) {
      router.replace(doneHref(draft.publishedId));
      return;
    }
    if (held) {
      router.replace(stepHref("review"));
      return;
    }
    if (!allowed) router.replace(stepHref("details"));
  }, [hydrated, mine, owner, finished, draft.publishedId, held, allowed, router]);

  return {
    draft,
    ready: hydrated && mine && allowed && !finished && !draft.publishedId && !held,
  };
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
