"use client";

import { useEffect } from "react";
import { resetDraft } from "@/lib/onboarding-store";

/**
 * Clears any leftover wizard draft when the welcome screen mounts, so starting
 * onboarding again never resurrects a previous applicant's half-filled form
 * from sessionStorage. Renders nothing.
 */
export function ResetDraftOnMount() {
  useEffect(() => {
    resetDraft();
  }, []);
  return null;
}
