import Link from "next/link";
import { FacultyLearnersTable } from "@/components/faculty/cohort/faculty-learners-table";
import { Folder, Stars02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { facultyGroupHref } from "@/lib/group-display";
import type { StudentProfile } from "@/lib/types/learners";

/**
 * The learner's homegroup — Figma 13728:182103: its name, members over seats
 * ("3/5 members", from the group's stored capacity), and the members as the
 * faculty roster draws them, in the compact four columns. The name opens the
 * group's faculty page. Auto-assign and Add member are drawn disabled:
 * changing a group is an admin act.
 */
export function HomegroupMembersCard({ group }: { group: StudentProfile["group"] }) {
  return (
    <Card className="flex flex-col gap-4 overflow-hidden pt-6">
      <div className="px-6">
        <CardHeader
          title={
            group ? (
              <Link
                href={facultyGroupHref(group.slug)}
                className="hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
              >
                {group.name}
              </Link>
            ) : (
              "Homegroup"
            )
          }
          badge={
            group ? (
              <Badge tone="yellow">
                {group.members.length}/{group.capacity} members
              </Badge>
            ) : null
          }
          actions={
            <>
              <Button variant="secondary" size="sm" disabled>
                <Stars02 className="size-5" />
                Auto-assign
              </Button>
              <Button size="sm" disabled>
                Add member
              </Button>
            </>
          }
          divider
        />
      </div>
      {group ? (
        <FacultyLearnersTable learners={group.members} compact />
      ) : (
        <div className="px-6 pb-6">
          <EmptyState icon={Folder} message="Not in a homegroup yet" />
        </div>
      )}
    </Card>
  );
}
