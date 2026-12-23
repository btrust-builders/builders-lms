"use client";

import { startTransition, useActionState } from "react";
import { markAttendance } from "@/app/actions/faculty";
import { CheckCircle, DotsVertical, Download01, Users01 } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { DropdownMenu, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { FormError } from "@/components/ui/form-actions";
import {
  Table,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import type { ActionState } from "@/lib/types/action-state";
import type { AttendanceRow } from "@/lib/types/live-sessions";
import {
  ATTENDANCE_STATUS,
  RSVP,
  type AttendanceStatus,
} from "@/lib/validation/live-session-options";

/**
 * "Attendance" — Figma 13728:166643: the cohort's learners with their group,
 * RSVP, this session's mark and "Sessions attended" (present over the
 * cohort's sessions with a register so far). The one write on the page.
 *
 * Each row's menu marks that learner present or absent; Mark all present
 * marks every learner not yet marked, so it never overwrites an absence — sent
 * `unmarkedOnly`, so neither does a mark made since this page loaded. All
 * disabled before the session starts (`canMark`) — the API's 409;
 * the page's `RefreshAfter` re-renders it when the session starts.
 *
 * Every control builds its FormData and calls the action inside a transition,
 * rather than submitting a `<form action>`: the menu items render in the top
 * layer, outside any form, and nothing here is a field that must survive a
 * reset (lesson 55). The page re-renders from the server on success, so the
 * marks shown are always the stored ones.
 *
 * Deviation: a "This session" column — the comp has nowhere to show a mark.
 * Export is drawn disabled.
 */
export function AttendanceCard({
  sessionId,
  rows,
  canMark,
}: {
  sessionId: string;
  rows: AttendanceRow[];
  canMark: boolean;
}) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    (prev, formData) => markAttendance(sessionId, prev, formData),
    null,
  );
  const mark = (status: AttendanceStatus, enrolments: string[], unmarkedOnly = false) => {
    const formData = new FormData();
    formData.set("status", status);
    formData.set("unmarkedOnly", String(unmarkedOnly));
    for (const id of enrolments) formData.append("enrolment", id);
    startTransition(() => formAction(formData));
  };
  const unmarked = rows.filter((row) => row.status === null).map((row) => row.enrolmentId);
  const disabled = !canMark || pending;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 px-6 pt-6 pb-4">
        <CardHeader
          title="Attendance"
          badge={<Badge>{rows.length}</Badge>}
          description={canMark ? undefined : "Attendance can be marked once the session starts."}
          actions={
            <>
              <Button
                variant="secondary"
                size="sm"
                disabled={disabled || unmarked.length === 0}
                onClick={() => mark("present", unmarked, true)}
              >
                <CheckCircle className="size-5" />
                {pending ? "Saving…" : "Mark all present"}
              </Button>
              <Button variant="secondary" size="sm" disabled>
                <Download01 className="size-5" />
                Export
              </Button>
            </>
          }
          divider
        />
        <FormError error={state?.error} />
      </div>
      {rows.length === 0 ? (
        <div className="px-6 pb-6">
          <EmptyState icon={Users01} message="No learners in this cohort yet" />
        </div>
      ) : (
        <Table aria-busy={pending}>
          <colgroup>
            <col />
            <col className="w-32" />
            <col className="w-28" />
            <col className="w-28" />
            <col className="w-24" />
            <col className="w-14" />
          </colgroup>
          <TableHead>
            <tr>
              <TableHeaderCell>Learner</TableHeaderCell>
              <TableHeaderCell>Group</TableHeaderCell>
              <TableHeaderCell>RSVP</TableHeaderCell>
              <TableHeaderCell>This session</TableHeaderCell>
              <TableHeaderCell>Attended</TableHeaderCell>
              <TableHeaderCell>
                <span className="sr-only">Actions</span>
              </TableHeaderCell>
            </tr>
          </TableHead>
          <tbody>
            {rows.map((row) => (
              <TableRow key={row.enrolmentId}>
                <TableCell>
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={row.name} className="size-10 shrink-0" />
                    <span className="truncate text-sm font-medium text-gray-900">{row.name}</span>
                  </div>
                </TableCell>
                <TableCell className="truncate text-sm text-gray-600">
                  {row.groupName ?? "—"}
                </TableCell>
                <TableCell>
                  {row.rsvp ? (
                    <Badge tone={RSVP[row.rsvp].tone}>{RSVP[row.rsvp].label}</Badge>
                  ) : (
                    <span className="text-sm text-gray-400">No reply</span>
                  )}
                </TableCell>
                <TableCell>
                  {row.status ? (
                    <Badge tone={ATTENDANCE_STATUS[row.status].tone}>
                      {ATTENDANCE_STATUS[row.status].label}
                    </Badge>
                  ) : (
                    <span className="text-sm text-gray-400">Not marked</span>
                  )}
                </TableCell>
                <TableCell className="text-sm text-gray-600">
                  {row.logged === 0 ? "—" : `${row.attended}/${row.logged}`}
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu
                    label={`Attendance for ${row.name}`}
                    width={186}
                    align="end"
                    items={[
                      {
                        key: "present",
                        label: "Mark present",
                        disabled: disabled || row.status === "present",
                        onSelect: () => mark("present", [row.enrolmentId]),
                      },
                      {
                        key: "absent",
                        label: "Mark absent",
                        disabled: disabled || row.status === "absent",
                        onSelect: () => mark("absent", [row.enrolmentId]),
                      },
                    ]}
                    renderTrigger={(props: MenuTriggerProps) => (
                      <Button variant="ghost" size="icon-sm" {...props}>
                        <DotsVertical />
                      </Button>
                    )}
                  />
                </TableCell>
              </TableRow>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
