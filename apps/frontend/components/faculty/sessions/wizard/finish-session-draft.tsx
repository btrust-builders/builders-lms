"use client";

import { useEffect } from "react";
import { finishDraft } from "@/lib/session-draft-store";

/**
 * Tells the draft store the wizard is over and which session it scheduled —
 * if this tab's draft is the one that published it (`finishDraft` checks):
 * the stored draft goes, and every step now redirects to the session, so a
 * Back press out of the success screen cannot land on a live Publish button.
 * An old success page reopened later changes nothing.
 * Here, not on Review, whose own guard would redirect before this screen
 * rendered — as `FinishPathwayDraft` explains.
 */
export function FinishSessionDraft({ id }: { id: string }) {
  useEffect(() => {
    finishDraft(id);
  }, [id]);
  return null;
}
