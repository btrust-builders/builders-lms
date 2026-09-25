"use client";

import { useEffect } from "react";
import { finishDraft } from "@/lib/pathway-draft-store";

/**
 * Tells the draft store the wizard is over and which pathway it produced.
 *
 * That one call drops the persisted draft and makes every step redirect to the
 * new pathway, so a Back press out of this screen cannot land on a blank form
 * or on a live Create button that would duplicate the pathway.
 *
 * It happens HERE rather than on the Review step, where it first lived: Review
 * is itself guarded, so marking the wizard finished there made its own guard
 * fire and redirect before this screen could render.
 *
 * Null-rendering and client-only so the success page stays a server component —
 * the same trick as `components/onboarding/reset-draft-on-mount`.
 */
export function FinishPathwayDraft({ slug }: { slug: string }) {
  useEffect(() => {
    finishDraft(slug);
  }, [slug]);
  return null;
}
