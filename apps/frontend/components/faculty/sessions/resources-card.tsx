import { Link01 } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { SessionResourceResponse } from "@builders-lms/api-types";

/**
 * "Resources" — Figma 13728:166643. Links only: there is no file storage, so
 * the comp's file cards are not drawn and each resource is a row in the style
 * of its URL card — the link glyph and the resource's title, opening in a new
 * tab.
 */
export function ResourcesCard({
  resources,
  actions,
}: {
  resources: SessionResourceResponse[];
  /** Review & Publish's edit pencil. */
  actions?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Resources" actions={actions} divider />
      {resources.length === 0 ? (
        <EmptyState icon={Link01} message="No resources for this session" />
      ) : (
        <ul className="flex flex-col gap-2">
          {resources.map((resource) => (
            <li key={resource.url}>
              <a
                href={resource.url}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500"
              >
                <Link01 className="size-5 shrink-0 text-gray-500" />
                <span className="truncate underline">{resource.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
