"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Checkbox } from "@/components/ui/checkbox";
import { Flag } from "@/components/ui/flag";
import { SummaryCard, type SummaryItem } from "@/components/ui/summary-card";
import { TextLink } from "@/components/ui/text-link";
import { StepShell } from "@/components/onboarding/step-shell";
import { useOnboarding, useStepGuard } from "@/components/onboarding/use-onboarding";
import { engagementModeLabel, pathwayLabel } from "@/lib/data/pathways";

// The country and time-zone display labels are resolved at step 1 and carried
// in the draft, so this screen does not pull the 280- and 418-entry data
// tables (34 kB) into its client bundle just to run two lookups.

/** Onboarding step 2 of 3 — Figma node 12489:71405. */
export default function OnboardingConfirmPage() {
  const router = useRouter();
  const { data, update } = useOnboarding();
  const ready = useStepGuard(["email", "fullName"], "/onboarding/profile");
  const [error, setError] = useState<string | null>(null);

  // Nothing is rendered until the draft is known to be complete, so the card
  // never flashes empty values before the guard redirects.
  if (!ready) return null;

  const items: SummaryItem[] = [
    { label: "Email", value: data.email },
    { label: "Full Name", value: data.fullName },
    { label: "Pathway", value: pathwayLabel(data.pathway) },
    { label: "Engagement Mode", value: engagementModeLabel(data.engagementMode) },
    {
      label: "Country",
      value: (
        <>
          <Flag code={data.country} />
          {data.countryName}
        </>
      ),
    },
    { label: "Time Zone", value: data.timezoneLabel },
    { label: "Github Handle", value: data.githubHandle || "—" },
    { label: "Discord Handle", value: data.discordHandle || "—" },
  ];

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data.acceptedTerms) {
      setError("You must accept the Terms & Conditions");
      return;
    }
    router.push("/onboarding/password");
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepShell
        step={2}
        title="Confirm Details"
        description="Almost there! Confirm all details entered to complete your registration."
        backHref="/onboarding/profile"
        submitLabel="Confirm details & continue"
      >
        <SummaryCard
          title="Personal & Program Info"
          items={items}
          action={{ label: "Edit", href: "/onboarding/profile" }}
        />
        <Checkbox
          name="acceptedTerms"
          checked={data.acceptedTerms}
          onChange={(e) => {
            // Straight to the draft rather than local state: a useState
            // initialiser runs during the hydration render, when the store
            // still returns the empty server snapshot, so a saved value would
            // never be restored on Back.
            update({ acceptedTerms: e.target.checked });
            setError(null);
          }}
          error={error ?? undefined}
          label={
            <>
              By checking this box, you accept our{" "}
              <TextLink href="/terms" underline>
                Terms &amp; Conditions
              </TextLink>
            </>
          }
        />
      </StepShell>
    </form>
  );
}
