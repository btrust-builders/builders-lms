import { FinishPathwayDraft } from "@/components/admin/pathway/finish-pathway-draft";
import { WizardShell } from "@/components/admin/pathway/wizard-shell";
import { SuccessScreen } from "@/components/ui/success-screen";
import { getPathwayDetail } from "@/lib/mock/pathways";
import { requireParams, type SearchParams } from "@/lib/search-params";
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
  const detail = getPathwayDetail(slug);
  const title = detail?.pathway.title ?? "your new pathway";

  return (
    <>
      <FinishPathwayDraft slug={slug} />
      <WizardShell current="review" allComplete>
        {/* The card clips the confetti on its way out, the way the auth panel
            does — Confetti is `absolute inset-0` against the nearest positioned
            ancestor and inherits its overflow. */}
        <div className="relative -m-8 overflow-hidden p-8">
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
