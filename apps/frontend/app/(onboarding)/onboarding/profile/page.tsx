import { connection } from "next/server";
import { Suspense } from "react";
import { ProfileForm } from "@/components/onboarding/profile-form";
import { listPathwayOptions } from "@/lib/api/catalogue";

/**
 * Onboarding step 1 of 3. A server component so the pathway picker's options
 * come from the catalogue — the published pathways, `GET /catalogue/pathways`
 * — rather than a list frozen in the bundle. A failed fetch is `null`, which
 * the form reports against the Pathway field rather than offering nothing
 * silently.
 */
export default async function OnboardingProfilePage() {
  // Per request, not at build: nothing else here is dynamic, so without this
  // the build would prerender the picker with whatever the catalogue held
  // then — or nothing, where the API is not up during the build.
  await connection();
  const pathways = await listPathwayOptions().catch(() => null);

  // useSearchParams needs a Suspense boundary in the Next 16 App Router.
  return (
    <Suspense fallback={null}>
      <ProfileForm pathways={pathways} />
    </Suspense>
  );
}
