import { FinishPathwayDraft } from "@/components/admin/pathway/finish-pathway-draft";
import { WizardShell } from "@/components/admin/pathway/wizard-shell";
import { SuccessScreen } from "@/components/ui/success-screen";
import { getPathway } from "@/lib/api/pathways";
import { one, requireParams, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Pathway created" };

/**
 * The wizard's success screen — Figma 12489:85174.
 *
 * A server component, unlike the four steps before it: there is nothing
 * interactive here, and reading the pathway back by slug means the page
 * survives a hard refresh and can name the pathway without the draft, which has
 * just been cleared. `?slug=` has to be in the URL regardless, because both
 * buttons link to the new pathway.
 */
export default async function PathwayCreatedStep({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();

  const { slug } = await requireParams(searchParams, ["slug"], "/admin/pathways");
  // Set by the Review step when the pathway was created but its cover was not.
  const coverFailed = one(await searchParams, "cover") === "failed";
  // Was a fixture lookup, which 404'd for a pathway that was a row but not a
  // fixture. The fallback stays for the case where the fetch itself fails —
  // the success screen must not blow up after the pathway was created.
  const detail = await getPathway(slug).catch(() => null);
  const title = detail?.pathway.title ?? "your new pathway";

  return (
    <>
      <FinishPathwayDraft slug={slug} />
      <WizardShell current="review" allComplete>
        {/* The card clips the confetti on its way out, the way the auth panel
            does — Confetti is `absolute inset-0` against the nearest positioned
            ancestor and inherits its overflow. */}
        <div className="relative -m-8 overflow-hidden p-8">
          {coverFailed && (
            // z-10, as SuccessScreen's copy is, so the confetti falls behind it.
            <p
              role="status"
              className="relative z-10 mb-6 rounded-lg border border-yellow-500 bg-yellow-50 px-4 py-3 text-sm text-yellow-700"
            >
              The pathway was created, but its cover image couldn&apos;t be uploaded.
            </p>
          )}
          <SuccessScreen
            size="md"
            title="Pathway Created Successfully"
            description={`You've successfully added ${title} to the dashboard. You can add contents to all the lectures before and add other details before publishing.`}
            secondaryCta={{
              label: "Add lecture contents",
              // The Content Editor is a later slice, so this goes to the
              // pathway's own curriculum tab, which is where those contents
              // will be edited from.
              href: `/admin/pathways/${slug}?tab=curriculum`,
            }}
            cta={{ label: "View Pathway", href: `/admin/pathways/${slug}` }}
          />
        </div>
      </WizardShell>
    </>
  );
}
