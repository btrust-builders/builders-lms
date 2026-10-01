"use client";

import { DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useRowSelection } from "@/components/admin/use-row-selection";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Flag } from "@/components/ui/flag";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import { directoryRoleLabel } from "@/lib/admin-display";
import type { AdminUser } from "@/lib/types/admin";
import { USER_ROLE_TONES, type UserStatus } from "@/lib/validation/admin-options";

/**
 * The user directory table — Figma 12489:72144.
 *
 * `"use client"` only because of row selection, which it shares with the
 * pathway learners table through `useRowSelection`; everything else on the page
 * is a server component.
 *
 * Figma lays this out as seven vertical "Column" frames because that is how its
 * auto-layout works. It is a real `<table>` here — it is tabular data, and the
 * column frames would give a screen reader nothing to read a row with.
 */
const STATUS: Record<UserStatus, { label: string; tone: BadgeTone }> = {
  active: { label: "Active", tone: "green" },
  inactive: { label: "Inactive", tone: "gray" },
  "at-risk": { label: "At risk", tone: "red" },
};

/** Self-paced learners are picked out in teal, as the design draws them. */
const roleTone = ({ role, mode }: AdminUser): BadgeTone =>
  role === "student" && mode === "self-paced" ? "teal" : role ? USER_ROLE_TONES[role] : "blue";

export function UsersTable({ users }: { users: AdminUser[] }) {
  const { selected, allSelected, toggleAll, toggleOne } = useRowSelection(users.map((u) => u.id));

  return (
    <Table>
      <colgroup>
        {/* Figma's column widths, except that User borrows 4px from Pathway:
            at exactly 308 the longest address in the fixtures ellipsises by a
            few pixels, which the design does not show. Pathway has the slack. */}
        <col className="w-[312px]" />
        <col className="w-[130px]" />
        <col className="w-[186px]" />
        <col className="w-[305px]" />
        <col className="w-[110px]" />
        <col className="w-[68px]" />
      </colgroup>
      <TableHead>
        <tr>
          <TableHeaderCell>
            <span className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all users"
                className="size-5 rounded border-gray-300 accent-secondary-500"
              />
              User
            </span>
          </TableHeaderCell>
          <TableHeaderCell>Country</TableHeaderCell>
          <TableHeaderCell>Role</TableHeaderCell>
          <TableHeaderCell>Pathway</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
          <TableHeaderCell>
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </tr>
      </TableHead>
      <tbody>
        {users.map((user) => {
          const status = STATUS[user.status];
          return (
            <TableRow key={user.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.has(user.id)}
                    onChange={() => toggleOne(user.id)}
                    aria-label={`Select ${user.name}`}
                    className="size-5 shrink-0 rounded border-gray-300 accent-secondary-500"
                  />
                  <Avatar name={user.name} />
                  <div className="ml-1 min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{user.name}</p>
                    <p className="truncate text-sm text-gray-500">{user.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2 text-sm text-gray-600">
                  <Flag code={user.countryCode} />
                  {user.countryName}
                </span>
              </TableCell>
              <TableCell>
                <Badge tone={roleTone(user)}>{directoryRoleLabel(user.role, user.mode)}</Badge>
              </TableCell>
              <TableCell className="text-sm text-gray-600">{user.pathway ?? "-"}</TableCell>
              <TableCell>
                <Badge tone={status.tone}>{status.label}</Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled
                  aria-label={`Actions for ${user.name}`}
                >
                  <DotsVertical />
                </Button>
              </TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </Table>
  );
}
