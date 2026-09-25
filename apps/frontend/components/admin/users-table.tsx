"use client";

import { useState } from "react";
import { DotsVertical } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Flag } from "@/components/ui/flag";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { AdminUser, UserStatus } from "@/lib/types/admin";

/**
 * The user directory table — Figma 12489:72144.
 *
 * `"use client"` only because of row selection; everything else on the page is
 * a server component. Selection is local state rather than a URL param: it is
 * transient, and putting seven checkbox ids in the query string would make the
 * page's own links unshareable.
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

/** Role pill colours, keyed off the label the design prints. */
function roleTone(label: string): BadgeTone {
  if (label === "Faculty") return "gray";
  if (label === "Mentor") return "purple";
  return label.includes("Self-paced") ? "teal" : "blue";
}

export function UsersTable({ users }: { users: AdminUser[] }) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const allSelected = users.length > 0 && selected.size === users.length;
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(users.map((u) => u.id)));
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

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
                  <Avatar name={user.name} src={user.avatarUrl} />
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
                <Badge tone={roleTone(user.roleLabel)}>{user.roleLabel}</Badge>
              </TableCell>
              <TableCell className="text-sm text-gray-600">{user.pathway ?? "-"}</TableCell>
              <TableCell>
                <Badge tone={status.tone}>{status.label}</Badge>
              </TableCell>
              <TableCell>
                <button
                  type="button"
                  disabled
                  aria-label={`Actions for ${user.name}`}
                  className="flex size-8 items-center justify-center rounded-md text-gray-400 disabled:pointer-events-none"
                >
                  <DotsVertical />
                </button>
              </TableCell>
            </TableRow>
          );
        })}
      </tbody>
    </Table>
  );
}
