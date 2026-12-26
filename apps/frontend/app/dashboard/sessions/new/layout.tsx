import { FacultyShell } from "@/components/faculty/faculty-shell";
import { sessionsHref } from "@/lib/live-session-display";

export const metadata = { title: "Schedule Live Session" };

/**
 * Schedule Live Session's chrome, hoisted out of the step pages so the sidebar
 * and back link do not remount between steps. A backstop, not a gate: layouts
 * do not re-render on client navigation, so every read and write the steps
 * make goes through a server action or page that calls `requireFaculty()`.
 */
export default function ScheduleSessionLayout({ children }: { children: React.ReactNode }) {
  return (
    <FacultyShell pathname={sessionsHref()} back={{ href: sessionsHref(), label: "Back" }}>
      {children}
    </FacultyShell>
  );
}
