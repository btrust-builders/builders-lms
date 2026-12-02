"use client";

import { DotsVertical } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type MenuItem, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
import {
  Table,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import { attendanceFraction, sessionDateLabel, sessionHref } from "@/lib/live-session-display";
import type { PastSession } from "@/lib/types/live-sessions";
import { RECORDING } from "@/lib/validation/live-session-options";

/**
 * Past Sessions' table — Figma 13728:165287: Session, Date, Attendance (present
 * of the cohort's learners; "—" before the register has a mark) and Recording.
 *
 * The comp's kebab has no contents; here it holds what a row can do today:
 * open the session, and open its recording when there is one. A client module
 * only because the menu is.
 *
 * Deviations: the cohort is named under the title (the list spans cohorts),
 * and a session with no recording reads "—" rather than "Not published".
 */
export function PastSessionsTable({ rows }: { rows: PastSession[] }) {
  return (
    <Table>
      <colgroup>
        <col />
        <col className="w-32" />
        <col className="w-28" />
        <col className="w-36" />
        <col className="w-16" />
      </colgroup>
      <TableHead>
        <tr>
          <TableHeaderCell>Session</TableHeaderCell>
          <TableHeaderCell>Date</TableHeaderCell>
          <TableHeaderCell>Attendance</TableHeaderCell>
          <TableHeaderCell>Recording</TableHeaderCell>
          <TableHeaderCell>
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </tr>
      </TableHead>
      <tbody>
        {rows.map(({ session, present, recording }) => {
          const pill = recording ? RECORDING[recording.published ? "published" : "unpublished"] : null;
          const items: MenuItem[] = [
            { key: "details", label: "View details", href: sessionHref(session.id) },
            ...(recording
              ? [{ key: "recording", label: "Open recording", href: recording.url }]
              : []),
          ];
          return (
            <TableRow key={session.id}>
              <TableCell>
                <p className="truncate text-sm text-gray-600">{session.title}</p>
                <p className="truncate text-xs text-gray-400">{session.cohort.title}</p>
              </TableCell>
              <TableCell className="text-sm text-gray-600">{sessionDateLabel(session.date)}</TableCell>
              <TableCell className="text-sm text-gray-600">
                {attendanceFraction(present, session.expected)}
              </TableCell>
              <TableCell>
                {pill ? <Badge tone={pill.tone}>{pill.label}</Badge> : <span className="text-sm text-gray-400">—</span>}
              </TableCell>
              <TableCell className="text-right">
                <DropdownMenu
                  label={`Actions for ${session.title}`}
                  items={items}
                  width={186}
                  align="end"
                  renderTrigger={(props: MenuTriggerProps) => (
                    <Button variant="ghost" size="icon-sm" {...props}>
                      <DotsVertical />
                    </Button>
                  )}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </Table>
  );
}
