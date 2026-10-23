import "server-only";
import { cache } from "react";
import { scopedPath, serverFetch, type ReadScope } from "@/lib/api-client";
import { narrowed, narrowedList } from "@/lib/api/narrowed";
import { getAuthCookie } from "@/lib/auth";
import type { Notice } from "@/lib/types/notices";
import { AUDIENCE_LABELS, NOTICE_TYPES } from "@/lib/validation/admin-options";
import type { NoticeListResponse, NoticeResponse } from "@builders-lms/api-types";

/**
 * Notices, from the backend.
 *
 * Read by three surfaces: the Notices card, the dashboard's Latest Notices,
 * and the sidebar badge. One React-`cache`d call, so a page rendering two of
 * them pays once.
 */

function toNotice(dto: NoticeResponse): Notice {
  return {
    id: dto.id,
    kind: narrowed("notice", dto.id, "kind", dto.kind, NOTICE_TYPES, "Announcement"),
    createdAt: dto.createdAt,
    title: dto.title,
    body: dto.body,
    audience: narrowedList("notice", dto.id, "audience", dto.audience, AUDIENCE_LABELS),
    author: dto.author,
  };
}

/**
 * The newest notices, newest first, and the counts over every notice:
 * `total`, `recent` (the week's) and `deadlines` (the week's Deadlines).
 */
export type NoticeList = Omit<NoticeListResponse, "notices"> & { notices: Notice[] };

/**
 * Throws `ApiError`; every caller has its own fallback. `scope` picks the
 * route — faculty read every notice too, through `/faculty/notices`.
 */
export const listNotices = cache(async function listNotices(
  scope: ReadScope = "admin",
): Promise<NoticeList> {
  const dto = await serverFetch<NoticeListResponse>(scopedPath(scope, "/notices"), {
    token: await getAuthCookie(),
  });
  return { ...dto, notices: dto.notices.map(toNotice) };
});
