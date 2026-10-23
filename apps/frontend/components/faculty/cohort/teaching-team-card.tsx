import { FacultyTile } from "@/components/admin/faculty-tile";
import { UserPlus02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { FacultyPerson } from "@/lib/types/faculty";

/**
 * "Teaching Team" — Figma 13728:170109: the cohort's faculty, as the admin
 * detail's Faculty Contact Card draws them (`FacultyTile`), with none of its
 * write actions — adding and removing faculty is an admin act. Message is
 * left out rather than disabled: no messaging surface exists anywhere.
 */
export function TeachingTeamCard({ faculty }: { faculty: FacultyPerson[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Teaching Team" badge={<Badge>{faculty.length}</Badge>} divider />
      {faculty.length === 0 ? (
        <EmptyState icon={UserPlus02} message="No faculty assigned" />
      ) : (
        <ul className="grid grid-cols-2 items-start gap-4">
          {faculty.map((person) => (
            <FacultyTile key={person.id} person={person} layout="tile" />
          ))}
        </ul>
      )}
    </Card>
  );
}
