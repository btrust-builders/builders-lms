import { FacultyTile } from "@/components/admin/faculty-tile";
import { UserPlus02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { FacultyPerson } from "@/lib/types/faculty";
import { cn } from "@/lib/utils";

/**
 * "Teaching Team" — Figma 13728:170109: the cohort's faculty, as the admin
 * detail's Faculty Contact Card draws them (`FacultyTile`), with none of its
 * write actions — adding and removing faculty is an admin act. Message is
 * left out rather than disabled: no messaging surface exists anywhere.
 *
 * The Student profile draws the same people as "Assigned Faculty / Mentor"
 * (13728:181890), one per row — `title` and `columns` are that difference.
 * Its View is left out too: there is no faculty profile page to open.
 */
export function TeachingTeamCard({
  faculty,
  title = "Teaching Team",
  columns = 2,
}: {
  faculty: FacultyPerson[];
  title?: string;
  columns?: 1 | 2;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title={title} badge={<Badge>{faculty.length}</Badge>} divider />
      {faculty.length === 0 ? (
        <EmptyState icon={UserPlus02} message="No faculty assigned" />
      ) : (
        <ul className={cn("grid items-start gap-4", columns === 2 && "grid-cols-2")}>
          {faculty.map((person) => (
            <FacultyTile key={person.id} person={person} layout="tile" />
          ))}
        </ul>
      )}
    </Card>
  );
}
