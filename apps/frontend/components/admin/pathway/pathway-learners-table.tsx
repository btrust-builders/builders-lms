"use client";

import { DotsVertical } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useRowSelection } from "@/components/admin/use-row-selection";
import { Avatar } from "@/components/ui/avatar";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Flag } from "@/components/ui/flag";
import { ProgressBar } from "@/components/ui/progress-bar";
import { Table, TableCell, TableHead, TableHeaderCell, TableRow } from "@/components/ui/table";
import type { LearnerProgressStatus, PathwayLearner } from "@/lib/types/pathways";

const STATUS: Record<LearnerProgressStatus, { label: string; tone: BadgeTone }> = {
  "on-track": { label: "On track", tone: "green" },
  completed: { label: "Completed", tone: "green" },
  behind: { label: "Behind", tone: "yellow" },
  "at-risk": { label: "At risk", tone: "red" },
};

/**
 * The Learners table — Figma 12489:90216.
 *
 * `"use client"` only for row selection, which it shares with the users
 * directory through `useRowSelection`; the column sets differ enough that the
 * bodies stay separate.
 */
export function PathwayLearnersTable({ learners }: { learners: PathwayLearner[] }) {
  const ids = learners.map((l) => l.id);
  const { selected, allSelected, toggleAll, toggleOne } = useRowSelection(ids);

  return (
    <Table>
      <colgroup>
        <col className="w-[280px]" />
        <col className="w-[130px]" />
        <col className="w-[140px]" />
        <col className="w-[220px]" />
        <col className="w-[160px]" />
        <col className="w-[120px]" />
        <col className="w-[61px]" />
      </colgroup>
      <TableHead>
        <tr>
          <TableHeaderCell>
            <span className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                aria-label="Select all learners"
                className="size-5 rounded border-gray-300 accent-secondary-500"
              />
              User
            </span>
          </TableHeaderCell>
          <TableHeaderCell>Country</TableHeaderCell>
          <TableHeaderCell>Date enrolled</TableHeaderCell>
          <TableHeaderCell>Progress</TableHeaderCell>
          <TableHeaderCell>Homegroup</TableHeaderCell>
          <TableHeaderCell>Status</TableHeaderCell>
          <TableHeaderCell>
            <span className="sr-only">Actions</span>
          </TableHeaderCell>
        </tr>
      </TableHead>
      <tbody>
        {learners.map((learner) => {
          const status = STATUS[learner.status];
          return (
            <TableRow key={learner.id}>
              <TableCell>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.has(learner.id)}
                    onChange={() => toggleOne(learner.id)}
                    aria-label={`Select ${learner.name}`}
                    className="size-5 shrink-0 rounded border-gray-300 accent-secondary-500"
                  />
                  <Avatar name={learner.name} />
                  <div className="ml-1 min-w-0">
                    <p className="truncate text-sm font-medium text-gray-900">{learner.name}</p>
                    <p className="truncate text-sm text-gray-500">{learner.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <span className="flex items-center gap-2 text-sm text-gray-600">
                  <Flag code={learner.countryCode} />
                  {learner.countryName}
                </span>
              </TableCell>
              <TableCell className="text-sm text-gray-600">{learner.enrolledOn}</TableCell>
              <TableCell>
                <span className="flex items-center gap-3">
                  <ProgressBar
                    value={learner.progress}
                    label={`${learner.name} progress`}
                    className="flex-1"
                  />
                  <span className="shrink-0 text-sm text-gray-600">{learner.progress}%</span>
                </span>
              </TableCell>
              <TableCell className="text-sm text-gray-600">{learner.homegroup}</TableCell>
              <TableCell>
                <Badge tone={status.tone}>{status.label}</Badge>
              </TableCell>
              <TableCell>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled
                  aria-label={`Actions for ${learner.name}`}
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
