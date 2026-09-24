"use client";

import { useEffect } from "react";
import { SuccessScreen } from "@/components/ui/success-screen";
import { engagementModeLabel, pathwayLabel } from "@/lib/data/pathways";
import { useOnboarding } from "@/components/onboarding/use-onboarding";
import { clearPersistedDraft } from "@/lib/onboarding-store";

const GENERIC =
  "Your account has been created and your password set successfully. Access your dashboard to begin your journey.";

/**
 * Onboarding screen 5 of 5 — Figma node 12489:71205.
 *
 * Reached only after `completeOnboarding` has created the account and set the
 * auth cookie. The draft is dropped from sessionStorage here so the
 * applicant's details do not linger, but the in-memory copy is left alone so
 * this screen can still name their pathway.
 */
export default function OnboardingCompletePage() {
  const { data } = useOnboarding();

  useEffect(() => {
    clearPersistedDraft();
  }, []);

  const pathway = data.pathway ? pathwayLabel(data.pathway) : "";
  const mode = data.engagementMode ? engagementModeLabel(data.engagementMode) : "";
  const description =
    pathway && mode
      ? `You\u2019ve been successfully added to ${pathway} as a ${mode} participant and your password created successfully. Access your dashboard to begin your journey.`
      : GENERIC;

  return (
    <SuccessScreen
      title="Registration Complete & Account Created Successfully"
      description={description}
      cta={{ label: "Access dashboard", href: "/dashboard" }}
    />
  );
}
