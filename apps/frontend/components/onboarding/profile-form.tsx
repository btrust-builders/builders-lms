"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Flag } from "@/components/ui/flag";
import { StepShell } from "@/components/onboarding/step-shell";
import { useOnboarding } from "@/components/onboarding/use-onboarding";
import { COUNTRY_OPTIONS } from "@/lib/data/countries";
import { TIME_ZONES, guessTimeZone } from "@/lib/data/timezones";
import {
  ENGAGEMENT_MODE_OPTIONS,
  optionResolver,
  resolveEngagementMode,
} from "@/lib/data/pathways";
import type { SelectOption } from "@/lib/options";
import { profileSchema, type ProfileValues } from "@/lib/validation/onboarding";
import { fieldErrorsOf } from "@/lib/validation/form-errors";

/** Fields the invite link can supply, and which then stay read-only. */
const LOCKABLE = ["email", "pathway", "engagementMode"] as const;

const labelOf = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value;

/**
 * Onboarding step 1 of 3 — Figma node 12489:71287. The form; the page
 * fetches the pathway options and hands them in.
 *
 * Fields supplied by the Homerun invite link (email, pathway, engagement mode)
 * are locked and tinted #F9FAFB, matching the design. The time zone is
 * pre-selected from the browser and gets the same tint, but stays editable.
 */
export function ProfileForm({ pathways }: { pathways: readonly SelectOption[] | null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, update, hydrated } = useOnboarding();

  // Only the fields the visitor has actually touched are held in state; the
  // rest are derived on every render from the draft and the invite link. That
  // keeps seeding out of an effect, which would mean setState-in-effect.
  const [edits, setEdits] = useState<Partial<ProfileValues>>({});
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});

  const invite = {
    source: searchParams.get("src") ?? "direct",
    email: searchParams.get("email") ?? "",
    pathway: optionResolver(pathways ?? [])(searchParams.get("pathway")),
    engagementMode: resolveEngagementMode(searchParams.get("mode")),
  };

  // A field is locked if this visit carried it in the invite link, or if an
  // earlier visit did and recorded it in the draft — the query string is gone
  // once the visitor navigates Back from a later step.
  const isLocked = (key: (typeof LOCKABLE)[number]) =>
    Boolean(invite[key]) || data.locked.includes(key);

  // A saved draft wins over the invite link, which wins over empty. The time
  // zone guess is gated on `hydrated` because Intl is browser-only and would
  // otherwise differ between the server render and hydration.
  const values: ProfileValues = {
    email: data.email || invite.email,
    fullName: data.fullName,
    pathway: data.pathway || invite.pathway,
    engagementMode: data.engagementMode || invite.engagementMode,
    country: data.country,
    timezone: data.timezone || (hydrated ? (guessTimeZone() ?? "") : ""),
    githubHandle: data.githubHandle,
    discordHandle: data.discordHandle,
    ...edits,
  };

  const set = <K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) => {
    setEdits((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = profileSchema.safeParse(values);
    if (!result.success) {
      setErrors(fieldErrorsOf(result.error));
      return;
    }
    // Commit to the draft only once the step is valid, so a half-filled form
    // cannot reach the Confirm screen.
    update({
      ...result.data,
      pathwayTitle: labelOf(pathways ?? [], result.data.pathway),
      countryName: labelOf(COUNTRY_OPTIONS, result.data.country),
      timezoneLabel: labelOf(TIME_ZONES, result.data.timezone),
      source: data.source || invite.source,
      locked: LOCKABLE.filter(isLocked),
    });
    router.push("/onboarding/confirm");
  }

  const firstError = (key: keyof ProfileValues) => errors[key]?.[0];

  return (
    <form onSubmit={handleSubmit} noValidate>
      <StepShell
        step={1}
        title="Let’s Complete Your Registration"
        backHref="/onboarding"
        submitLabel="Continue"
      >
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          prefilled={isLocked("email")}
          readOnly={isLocked("email")}
          onChange={(e) => set("email", e.target.value)}
          error={firstError("email")}
        />

        <div className="flex flex-col gap-4 lg:flex-row">
          <Select
            label="Pathway"
            placeholder="Select a pathway"
            options={pathways ?? []}
            value={values.pathway}
            prefilled={isLocked("pathway")}
            disabled={isLocked("pathway")}
            onChange={(e) => set("pathway", e.target.value)}
            error={
              firstError("pathway") ??
              (pathways === null ? "Could not load pathways. Refresh to try again." : undefined)
            }
            containerClassName="min-w-0 lg:w-[404px] lg:shrink-0"
          />
          <Select
            label="Engagement Mode"
            containerClassName="min-w-0 lg:flex-1"
            placeholder="Select a mode"
            options={ENGAGEMENT_MODE_OPTIONS}
            value={values.engagementMode}
            prefilled={isLocked("engagementMode")}
            disabled={isLocked("engagementMode")}
            onChange={(e) => set("engagementMode", e.target.value)}
            error={firstError("engagementMode")}
          />
        </div>

        <Input
          label="Full Name"
          autoComplete="name"
          placeholder="Your full name"
          value={values.fullName}
          onChange={(e) => set("fullName", e.target.value)}
          error={firstError("fullName")}
        />

        <div className="flex flex-col gap-4 lg:flex-row">
          <Select
            label="Country"
            containerClassName="min-w-0 lg:flex-1"
            placeholder="Select your country"
            options={COUNTRY_OPTIONS}
            value={values.country}
            leadingIcon={<Flag code={values.country} />}
            onChange={(e) => set("country", e.target.value)}
            error={firstError("country")}
          />
          <Select
            label="Time Zone"
            containerClassName="min-w-0 lg:flex-1"
            placeholder="Select your time zone"
            options={TIME_ZONES}
            value={values.timezone}
            prefilled
            onChange={(e) => set("timezone", e.target.value)}
            error={firstError("timezone")}
          />
        </div>

        <div className="flex flex-col gap-4 lg:flex-row">
          <Input
            label="Github Handle"
            containerClassName="min-w-0 lg:flex-1"
            placeholder="github.com/username"
            value={values.githubHandle}
            onChange={(e) => set("githubHandle", e.target.value)}
            error={firstError("githubHandle")}
          />
          <Input
            label="Discord Handle"
            containerClassName="min-w-0 lg:flex-1"
            placeholder="@username"
            value={values.discordHandle}
            onChange={(e) => set("discordHandle", e.target.value)}
            error={firstError("discordHandle")}
          />
        </div>
      </StepShell>
    </form>
  );
}
