"use client";

import { X } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export interface PickedPerson {
  id: string;
  name: string;
  /** The second line: a faculty member's role, a learner's email. */
  secondary: string;
}

/**
 * The two-column list of people a picker has chosen, each removable — Figma
 * 12489:75054 (Create Cohort's faculty) and 12489:74444 (Create Group's
 * learners).
 *
 * Shared because the two are the same block: same grid, same avatar, same two
 * stacked lines, same red ghost ×. Only which field feeds the second line
 * differs, so that is the only thing the caller names.
 */
export function PickedPeopleGrid({
  people,
  onRemove,
}: {
  people: readonly PickedPerson[];
  onRemove: (id: string) => void;
}) {
  if (people.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-3">
      {people.map((person) => (
        <li key={person.id} className="flex items-center gap-2">
          <Avatar name={person.name} className="size-8 text-xs" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium text-gray-900">{person.name}</span>
            <span className="truncate text-xs text-gray-500">{person.secondary}</span>
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Remove ${person.name}`}
            onClick={() => onRemove(person.id)}
            className="text-red-300 hover:text-red-500"
          >
            <X className="size-4" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
