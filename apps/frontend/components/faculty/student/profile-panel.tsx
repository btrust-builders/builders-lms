import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Flag } from "@/components/ui/flag";
import { githubUrl } from "@/lib/admin-display";
import { timeZoneLabel } from "@/lib/data/timezones";
import type { StudentProfile } from "@/lib/types/learners";
import { ENGAGEMENT_MODE_LABELS, asEngagementMode } from "@/lib/validation/pathway-options";

/** One label/value line of the panel; "—" when there is no value to show. */
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="flex min-w-0 items-center justify-end gap-2 text-right text-gray-900">
        {children || "—"}
      </dd>
    </div>
  );
}

/** A titled run of rows, ruled off from the next. */
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-gray-100 pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-xs font-semibold text-gray-400 uppercase">{title}</h3>
      <dl className="flex flex-col gap-2">{children}</dl>
    </section>
  );
}

/**
 * "Profile" — Figma 13728:182566: About, Program details and Socials, every
 * value real. Country, time zone, GitHub and Discord are what onboarding
 * collected and no screen read back until this one.
 *
 * Deviations: the time zone is the stored IANA zone through onboarding's own
 * label ("(GMT+01:00) Africa/Lagos"), not the comp's typed "GMT +1 (WAT)";
 * there is no LinkedIn row — onboarding never asks for one; Manage is drawn
 * disabled (editing a learner is an admin act).
 */
export function ProfilePanel({ profile }: { profile: StudentProfile }) {
  const { learner } = profile;
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Profile"
        actions={
          <Button variant="link" size="inline" disabled>
            Manage
          </Button>
        }
        divider
      />
      {/* Wrapped so `first:` finds the first group, not the header. */}
      <div className="flex flex-col gap-4">
        <Group title="About">
          <Row label="Name">
            <span className="truncate">{learner.name}</span>
          </Row>
          <Row label="Email">
            <span className="truncate">{learner.email}</span>
          </Row>
          <Row label="Country">
            {learner.countryCode && (
              <>
                {learner.countryName}
                <Flag code={learner.countryCode} />
              </>
            )}
          </Row>
          <Row label="Time zone">
            {profile.timezone && (
              <span className="truncate">{timeZoneLabel(profile.timezone)}</span>
            )}
          </Row>
          <Row label="Date joined">{profile.joinedOn}</Row>
        </Group>
        <Group title="Program details">
          <Row label="Assigned Pathway">
            <span className="truncate">{profile.pathwayTitle}</span>
          </Row>
          <Row label="Cohort">
            <span className="truncate">{profile.cohort.title}</span>
          </Row>
          <Row label="Engagement mode">
            <Badge tone="blue">{ENGAGEMENT_MODE_LABELS[asEngagementMode(profile.mode)]}</Badge>
          </Row>
        </Group>
        <Group title="Socials">
          <Row label="Github">
            {learner.githubHandle && (
              <>
                <span className="truncate">github.com/{learner.githubHandle}</span>
                <CopyButton text={githubUrl(learner.githubHandle)} label="Copy GitHub link" />
              </>
            )}
          </Row>
          <Row label="Discord">
            {learner.discordHandle && (
              <>
                <span className="truncate">@{learner.discordHandle}</span>
                <CopyButton text={learner.discordHandle} label="Copy Discord handle" />
              </>
            )}
          </Row>
        </Group>
      </div>
    </Card>
  );
}
