import { notFound } from "next/navigation";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { AgendaCard } from "@/components/faculty/sessions/agenda-card";
import { AttendanceCard } from "@/components/faculty/sessions/attendance-card";
import { BreakoutGroupsCard } from "@/components/faculty/sessions/breakout-groups-card";
import { ChecklistCard } from "@/components/faculty/sessions/checklist-card";
import { ResourcesCard } from "@/components/faculty/sessions/resources-card";
import { SessionDetailsCard } from "@/components/faculty/sessions/session-details-card";
import { SessionHeader } from "@/components/faculty/sessions/session-header";
import { LoadError } from "@/components/ui/load-error";
import { getMySession } from "@/lib/api/faculty";
import { isUuid } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "Live Session" };

const PATH = "/dashboard/sessions";
const BACK = { href: PATH, label: "Back" };

/**
 * Live Session Details — Figma 13728:166643, from `GET /faculty/sessions/{id}`.
 *
 * Left: Agenda, the register (Attendance — the page's one write, through
 * `markAttendance`) and Breakout Groups. Right: Session Details, "After the
 * session" and Resources (links only — the comp's separate URL card is folded
 * into it, since every resource is a link).
 *
 * Drawn disabled: Edit session, Shuffle Members, assigning facilitators,
 * Send reminder, Export and the checklist boxes. A malformed id or someone
 * else's session → `notFound()`.
 */
export default async function LiveSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [, detail] = await Promise.all([requireFaculty(), getMySession(id).catch(() => undefined)]);

  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <FacultyShell pathname={PATH} back={BACK}>
        <LoadError what="this session" />
      </FacultyShell>
    );
  }
  const now = new Date();

  return (
    <FacultyShell pathname={PATH} back={BACK}>
      <SessionHeader session={detail.session} now={now} />
      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex min-w-0 flex-col gap-6">
          <AgendaCard agenda={detail.agenda} />
          <AttendanceCard
            sessionId={detail.session.id}
            rows={detail.attendance}
            canMark={detail.canMark}
          />
          <BreakoutGroupsCard breakouts={detail.breakouts} />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <SessionDetailsCard detail={detail} />
          <ChecklistCard
            title="After the session"
            items={detail.checklist.filter((item) => item.phase === "after")}
            emptyMessage="Nothing to follow up"
          />
          <ResourcesCard resources={detail.resources} />
        </div>
      </div>
    </FacultyShell>
  );
}
