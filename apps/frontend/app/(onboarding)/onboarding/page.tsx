import { ButtonLink } from "@/components/ui/button";
import { ResetDraftOnMount } from "@/components/onboarding/reset-draft-on-mount";
import { one, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Welcome" };

/**
 * Onboarding screen 1 of 5 — Figma node 12489:70678.
 *
 * Entry point for the Homerun invite email. The pathway and engagement mode
 * are shown in the copy when the invite link carries them; the sentence falls
 * back to a generic form when it does not, rather than rendering the design's
 * literal `{Pathway Name}` placeholder.
 */
export default async function OnboardingWelcomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const pathway = one(params, "pathway");
  const mode = one(params, "mode");

  const query = new URLSearchParams();
  for (const key of ["src", "pathway", "mode", "email"]) {
    const value = one(params, key);
    if (value) query.set(key, value);
  }
  const continueHref = query.size
    ? `/onboarding/profile?${query.toString()}`
    : "/onboarding/profile";

  // The direct-link variant of this screen (Figma node 12489:70672) drops the
  // acceptance sentence entirely and opens with "Complete your profile below".
  const acceptance =
    pathway && mode
      ? `You’ve been accepted into ${pathway} as a ${mode} participant. `
      : pathway
        ? `You’ve been accepted into ${pathway}. `
        : "";

  return (
    <div className="flex flex-col gap-10">
      <ResetDraftOnMount />
      <div className="flex flex-col gap-2">
        <h1 className="max-w-[466px] font-display text-display-xl text-primary-700">
          Welcome to Btrust Builders!
        </h1>
        <p className="max-w-[476px] text-base text-primary-500">
          {acceptance}Complete your profile below to get started on your Bitcoin
          development journey.
        </p>
      </div>
      <div>
        <ButtonLink href={continueHref}>Complete registration</ButtonLink>
      </div>
    </div>
  );
}
