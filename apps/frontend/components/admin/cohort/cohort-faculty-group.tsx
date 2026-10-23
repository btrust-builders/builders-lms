import { Plus } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { FacultyPerson } from "@/lib/types/faculty";

/**
 * The cohort card's footer-left: overlapping faculty avatars, a dashed add
 * disc, and the count.
 *
 * The dashed `+` is an add affordance, not decoration, so it is a disabled
 * `Button` rather than a styled span — the rule stated in app-topbar.tsx.
 * Adding faculty to an existing cohort needs a people picker that this slice
 * does not build.
 */
export function CohortFacultyGroup({
  faculty,
  cohortTitle,
  canAdd = true,
}: {
  faculty: FacultyPerson[];
  cohortTitle: string;
  /** False on the faculty index, which has no write affordances. */
  canAdd?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      {faculty.length > 0 ? (
        // -space-x-2 overlaps them; the white ring is what makes the overlap
        // read as separate discs rather than one blob.
        <ul className="flex -space-x-2">
          {faculty.map((person) => (
            <li key={person.id}>
              <Avatar name={person.name} className="size-6 text-[10px] ring-2 ring-white" />
            </li>
          ))}
        </ul>
      ) : null}
      {canAdd ? (
        <Button
          variant="secondary"
          size="icon-sm"
          disabled
          className="size-6 rounded-full border-dashed shadow-none"
          aria-label={`Add faculty to ${cohortTitle}`}
        >
          <Plus className="size-3" />
        </Button>
      ) : null}
      <span className="text-xs text-gray-500">
        {faculty.length === 0 ? "No faculty yet" : `${faculty.length} Faculty`}
      </span>
    </div>
  );
}
