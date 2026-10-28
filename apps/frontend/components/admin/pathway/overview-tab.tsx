import {
  Calendar,
  CheckCircle,
  DotsVertical,
  Edit02,
  Link01,
  Plus,
  Trash01,
  UserPlus02,
  Users01,
  VideoRecorder,
  type IconProps,
} from "@/components/icons";
import { ExternalLinkMenu } from "@/components/admin/pathway/pathway-menus";
import { FacultyTile } from "@/components/admin/faculty-tile";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { PathwayOverview } from "@/lib/types/pathways";
import type { EngagementMode } from "@/lib/validation/pathway-options";

/**
 * The small secondary button a card header or empty state carries. Every one is
 * inert: the editors behind them are the Create wizard and Content Editor
 * slices, which do not exist yet.
 */
export function CardAction({
  icon: Icon,
  label,
}: {
  icon: React.ComponentType<IconProps>;
  label: string;
}) {
  return (
    <Button variant="secondary" size="sm" disabled>
      <Icon className="size-4" />
      {label}
    </Button>
  );
}

/**
 * The Overview tab — Figma 12489:80605 (Live Cohort) and 12489:75196
 * (Self-paced), with 12489:81233 / 12489:75964 as their empty states.
 *
 * The two modes are laid out as two separate components rather than one layout
 * with `mode` threaded through it. They share only Learning Objectives and
 * External Links; everything else — which cards exist, and whether the second
 * row is two columns or one — differs, and the single version had a `live`
 * boolean deciding four branches and a grid class.
 */
export function OverviewTab({
  overview,
  mode,
  pathwayId,
}: {
  overview: PathwayOverview;
  mode: EngagementMode;
  pathwayId: string;
}) {
  return mode === "live-cohort" ? (
    <LiveCohortOverview overview={overview} pathwayId={pathwayId} mode={mode} />
  ) : (
    <SelfPacedOverview overview={overview} pathwayId={pathwayId} mode={mode} />
  );
}

interface ModeProps {
  overview: PathwayOverview;
  pathwayId: string;
  mode: EngagementMode;
}

function LiveCohortOverview({ overview, pathwayId, mode }: ModeProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 items-start gap-4">
        <ObjectivesCard objectives={overview.objectives} />
        <BreakoutGroupsCard groups={overview.breakoutGroups} />
      </div>

      <div className="grid grid-cols-2 items-start gap-4">
        <ExternalLinksCard
          links={overview.externalLinks}
          action={<ExternalLinkMenu pathwayId={pathwayId} mode={mode} />}
        />
        <FacultyCard faculty={overview.faculty} />
      </div>

      <LiveSessionsCard sessions={overview.sessions} />
    </div>
  );
}

function SelfPacedOverview({ overview, pathwayId, mode }: ModeProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 items-start gap-4">
        <ObjectivesCard objectives={overview.objectives} />
        <EligibilityCard requirements={overview.eligibility} />
      </div>

      {/* Full width, with no Faculty card beside it. */}
      <ExternalLinksCard
        links={overview.externalLinks}
        action={<ExternalLinkMenu pathwayId={pathwayId} mode={mode} />}
      />

      <PacingCard entries={overview.sessions} />
    </div>
  );
}

/* --------------------------------- shared -------------------------------- */
/* Exported for the faculty pathway Overview, which arranges the same cards. */

export function ObjectivesCard({ objectives }: { objectives: readonly string[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Learning Objectives" actions={<CardAction icon={Edit02} label="Edit" />} />
      <ul className="flex flex-col gap-4">
        {objectives.map((objective) => (
          <li key={objective} className="flex gap-3">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-secondary-500" />
            <span className="text-sm text-gray-600">{objective}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/**
 * `action` is the header control: admin's live Add menu, or the faculty view's
 * disabled Add. `title` is the faculty comp's "Linked Channels".
 * `empty` replaces the "create one" empty state — a homegroup's one channel
 * is not a list of links to add to, and the header already has Add.
 */
export function ExternalLinksCard({
  links,
  action,
  title = "External Links",
  empty = (
    <EmptyState
      icon={Link01}
      message="No External links created"
      action={<CardAction icon={Plus} label="Add links" />}
    />
  ),
}: {
  links: PathwayOverview["externalLinks"];
  action: React.ReactNode;
  title?: string;
  empty?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title={title} actions={action} />
      {links.length === 0 ? (
        empty
      ) : (
        <ul className="flex flex-col gap-3">
          {links.map((link) => (
            <li
              key={link.id}
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-3"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-25 text-secondary-500">
                <Link01 />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-gray-900">{link.title}</p>
                <p className="truncate text-xs text-gray-400">{link.handle}</p>
              </div>
              <Button variant="secondary" size="sm" disabled>
                {link.actionLabel}
              </Button>
              <Button variant="ghost" size="icon-sm" disabled aria-label={`Edit ${link.title}`}>
                <Edit02 className="size-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled
                aria-label={`Remove ${link.title}`}
                className="text-red-500"
              >
                <Trash01 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------- live cohort ------------------------------ */

function BreakoutGroupsCard({ groups }: { groups: PathwayOverview["breakoutGroups"] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Breakout Groups"
        actions={
          groups.length > 0 ? (
            <Button variant="secondary" size="sm" disabled>
              View full roster
            </Button>
          ) : null
        }
      />
      {groups.length === 0 ? (
        <EmptyState
          icon={Users01}
          message="No Breakout Group Created"
          action={<CardAction icon={Plus} label="Create groups" />}
        />
      ) : (
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 text-left">
              <th className="pb-2 text-xs font-medium text-gray-600">Group</th>
              <th className="pb-2 text-xs font-medium text-gray-600">No. of learners</th>
              <th className="pb-2 text-xs font-medium text-gray-600">Scheduled Date &amp; Time</th>
              <th className="pb-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <tr key={group.id} className="border-b border-gray-200 last:border-0">
                <td className="py-3 text-sm text-gray-600">{group.name}</td>
                <td className="py-3 text-sm text-gray-600">{group.learners}</td>
                <td className="py-3 text-sm text-gray-600">{group.schedule}</td>
                <td className="py-3 text-right">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled
                    aria-label={`Actions for ${group.name}`}
                  >
                    <DotsVertical />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function FacultyCard({ faculty }: { faculty: PathwayOverview["faculty"] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Faculty Contact Card" actions={<CardAction icon={Plus} label="Add" />} />
      {faculty.length === 0 ? (
        <EmptyState
          icon={UserPlus02}
          message="No faculty added"
          action={<CardAction icon={Plus} label="Assign faculty" />}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {faculty.map((person) => (
            <FacultyTile
              key={person.id}
              person={person}
              layout="row"
              actions={
                <>
                  <Button variant="secondary" size="sm" disabled>
                    Send Message
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    disabled
                    aria-label={`Actions for ${person.name}`}
                  >
                    <DotsVertical />
                  </Button>
                </>
              }
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function LiveSessionsCard({ sessions }: { sessions: PathwayOverview["sessions"] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Live session schedule"
        actions={<CardAction icon={Plus} label="Add live session" />}
      />
      {sessions.length === 0 ? (
        <EmptyState
          icon={VideoRecorder}
          message="You have no live sessions setup"
          action={<CardAction icon={Plus} label="Create Live Sessions" />}
        />
      ) : (
        <ul className="grid grid-cols-3 gap-4">
          {sessions.map((session) => (
            <li
              key={session.id}
              className="flex flex-col gap-3 rounded-lg border border-gray-200 p-3"
            >
              <div className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary-25 text-secondary-500">
                  <VideoRecorder />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-gray-900">{session.title}</p>
                  <p className="text-xs text-gray-400">{session.timing}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" disabled>
                  <VideoRecorder className="size-4" />
                  Join live
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled
                  aria-label={`Edit ${session.title}`}
                >
                  <Edit02 className="size-5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------- self-paced ------------------------------- */

export function EligibilityCard({ requirements }: { requirements: readonly string[] }) {
  return (
    <Card className="flex flex-col gap-4 border-green-500/40 bg-green-50/40 p-6">
      <CardHeader
        title="Live Cohort Eligibility Requirements"
        actions={<CardAction icon={Edit02} label="Edit" />}
      />
      <ul className="flex flex-col gap-4">
        {requirements.map((item) => (
          <li key={item} className="flex gap-3">
            <CheckCircle className="mt-0.5 shrink-0 text-green-600" />
            <span className="text-sm text-gray-600">{item}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function PacingCard({ entries }: { entries: PathwayOverview["sessions"] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Pacing guide" actions={<CardAction icon={Edit02} label="Edit" />} />
      <ul className="flex flex-col">
        {entries.map((entry) => (
          <li
            key={entry.id}
            className="flex items-center justify-between gap-4 border-b border-gray-200 py-3 last:border-0"
          >
            <span className="flex items-center gap-2 text-sm text-gray-600">
              <Calendar className="size-4 text-gray-400" />
              {entry.title}
            </span>
            <span className="text-xs text-gray-400">{entry.timing}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
