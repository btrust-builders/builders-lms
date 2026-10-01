import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { ContentEditor } from "@/components/admin/pathway/content-editor";
import { getLecture } from "@/lib/api/curriculum";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Lecture content" };

/**
 * Lecture content editor — Figma "Content Editor" (12489:85295 and siblings).
 *
 * Reached from the "Add content" button on a curriculum item. A server
 * component that resolves the lecture and hands it to the client editor, the
 * same split as every other admin screen.
 *
 * The back link goes to the pathway's curriculum tab rather than to the pathway
 * index, because that is where the reader came from and what they are editing
 * a part of.
 */
export default async function LectureContentPage({
  params,
}: {
  params: Promise<{ id: string; itemId: string }>;
}) {
  await requireAdmin();

  const { id, itemId } = await params;
  // One request for the lecture and both breadcrumb titles — this replaces
  // `getPathwayDetail` plus `findWeekItem`, and the route still carries no
  // week segment because a lecture id is unique per pathway.
  const found = await getLecture(id, itemId);
  if (!found) notFound();

  const { item, weekTitle, pathwayTitle } = found;

  return (
    <AdminShell
      pathname="/admin/pathways"
      back={{ href: `/admin/pathways/${id}?tab=curriculum`, label: "Back" }}
    >
      {/* The comp's "Pathway Name / Week Title" trail. Nothing else in the app
          has a breadcrumb, so it is inline here rather than a primitive built
          for one caller. */}
      <nav aria-label="Breadcrumb" className="-mb-2">
        <ol className="flex items-center gap-1 text-sm text-gray-500">
          <li>{pathwayTitle}</li>
          <li aria-hidden="true">/</li>
          <li>{weekTitle}</li>
        </ol>
      </nav>

      <ContentEditor pathwayId={id} item={item} />
    </AdminShell>
  );
}
