import { ButtonLink } from "@/components/ui/button";
import { ResetDraftOnMount } from "@/components/onboarding/reset-draft-on-mount";
import { one, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Welcome" };

const PARAGRAPH = "max-w-[476px] text-base text-primary-500";

/**
 * Onboarding screen 1 of 5 — Figma node 12489:70678.
 *
 * Entry point for the invite email. Two paragraphs: an acceptance sentence
 * naming the pathway and engagement mode from the invite link, then the
 * standing call to action.
 *
 * The acceptance sentence is omitted entirely when the link carries no
 * pathway — the design writes it with `{Pathway Name}` placeholders, and those
 * braces are a designer's stand-in, not something to render at a real visitor.
 * That also matches the direct-link frame (12489:70672), which opens straight
 * on the call to action.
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

  // One sentence with an optional clause, so the stem is written once. A
  // half-filled invite still greets by pathway; mode without pathway falls
  // through to no sentence at all.
  const acceptance = pathway
    ? `You’ve been accepted into ${pathway}${mode ? ` as a ${mode} participant` : ""}.`
    : null;

  return (
    <div className="flex flex-col gap-10">
      <ResetDraftOnMount />
      <div className="flex flex-col gap-2">
        <h1 className="max-w-[466px] font-display text-display-xl text-primary-700">
          Welcome to Btrust Builders!
        </h1>
        {acceptance && <p className={PARAGRAPH}>{acceptance}</p>}
        <p className={PARAGRAPH}>
          Complete your profile below to get started on your Bitcoin development
          journey.
        </p>
      </div>
      <div>
        <ButtonLink href={continueHref}>Complete registration</ButtonLink>
      </div>
    </div>
  );
}
