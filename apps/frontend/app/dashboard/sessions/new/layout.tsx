import { FacultyShell } from "@/components/faculty/faculty-shell";
import { SessionDraftOwner } from "@/components/faculty/sessions/wizard/draft-owner";
import { sessionsHref } from "@/lib/live-session-display";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "Schedule Live Session" };

/**
 * Schedule Live Session's chrome, hoisted out of the step pages so the sidebar
 * and back link do not remount between steps. A backstop, not a gate: layouts
 * do not re-render on client navigation, so every read and write the steps
 * make goes through a server action or page that calls `requireFaculty()`.
 */
export default async function ScheduleSessionLayout({ children }: { children: React.ReactNode }) {
  const user = await requireFaculty();
  return (
    <FacultyShell pathname={sessionsHref()} back={{ href: sessionsHref(), label: "Back" }}>
      <SessionDraftOwner userId={user.id}>{children}</SessionDraftOwner>
    </FacultyShell>
  );
}
