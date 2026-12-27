import { FinishSessionDraft } from "@/components/faculty/sessions/wizard/finish-session-draft";
import { SessionWizardShell } from "@/components/faculty/sessions/wizard/session-wizard-shell";
import { SuccessScreen } from "@/components/ui/success-screen";
import { getMySession } from "@/lib/api/faculty";
import { sessionHref, sessionsHref } from "@/lib/live-session-display";
import { isUuid, requireParams, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { notFound } from "next/navigation";

export const metadata = { title: "Live Session scheduled" };

/**
 * The wizard's success screen — Figma 13728:181033. A server page: it reads
 * the session back by id, so it survives a refresh and can name the session
 * after the draft has gone.
 *
 * Deviation: no "notifications have been sent to all participants" — there
 * are no notifications yet.
 */
export default async function SessionScheduledStep({ searchParams }: { searchParams: SearchParams }) {
  await requireFaculty();
  const { id } = await requireParams(searchParams, ["id"], sessionsHref());
  if (!isUuid(id)) notFound();
  // The session exists by now; a failed read must not break this screen.
  const detail = await getMySession(id).catch(() => null);
  const title = detail?.session.title ?? "Your live session";

  return (
    <>
      <FinishSessionDraft id={id} />
      <SessionWizardShell current="review" allComplete>
        {/* The card clips the confetti, as Create Pathway's success screen does. */}
        <div className="relative -m-8 overflow-hidden p-8">
          <SuccessScreen
            size="md"
            title={`${title} has been Created Successfully`}
            description="You've successfully scheduled a live session."
            secondaryCta={{ label: "Back to Dashboard", href: "/dashboard" }}
            cta={{ label: "View Session", href: sessionHref(id) }}
          />
        </div>
      </SessionWizardShell>
    </>
  );
}
