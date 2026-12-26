"use client";

import { useEffect } from "react";
import { finishDraft } from "@/lib/session-draft-store";

/**
 * Tells the draft store the wizard is over and which session it scheduled:
 * the stored draft goes, and every step now redirects to the session, so a
 * Back press out of the success screen cannot land on a live Publish button.
 * Here, not on Review, whose own guard would redirect before this screen
 * rendered — as `FinishPathwayDraft` explains.
 */
export function FinishSessionDraft({ id }: { id: string }) {
  useEffect(() => {
    finishDraft(id);
  }, [id]);
  return null;
}
