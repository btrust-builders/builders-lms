import "server-only";
import { cache } from "react";
import { narrowed } from "@/lib/api/narrowed";
import { nullOn404, scopedPath, serverFetch, type ReadScope } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import { weekTimingLabel } from "@/lib/pathway-display";
import {
  CODE_LANGUAGES,
  weekLabel,
  type Block,
  type CurriculumWeek,
  type WeekItem,
} from "@/lib/types/pathways";
import type {
  Block as BlockDto,
  CurriculumWeekResponse,
  LectureDetailResponse,
  LectureResponse,
} from "@builders-lms/api-types";

/**
 * The Curriculum tab and the content editor, from the backend.
 *
 * Three things the wire deliberately does not carry, all derived here:
 * `label` (positional — sending it would be a second source of truth),
 * `timing` (a sentence rendered from structured columns, and "12 hours ago"
 * is relative to read time), and block `kind` narrowing.
 */

const path = (slug: string, rest = "") =>
  `/pathways/${encodeURIComponent(slug)}/${rest}`;

function toBlock(dto: BlockDto): Block {
  // The wire union and `lib/types/pathways.ts`'s union are field-for-field
  // identical except that `language` is a plain string here and `CodeLanguage`
  // there, so six of the seven variants were an identity map written out by
  // hand. Narrow the one that differs and pass the rest through.
  return dto.kind === "code"
    ? {
        ...dto,
        language: narrowed(
          "block",
          dto.id,
          "language",
          dto.language,
          CODE_LANGUAGES,
          "Plain Text",
        ),
      }
    : dto;
}

const toLecture = (dto: LectureResponse): WeekItem => ({
  id: dto.id,
  title: dto.title,
  description: dto.description,
  // The list response carries no content — the tab renders a title, a
  // description and a count, and `WeekItem.blocks`' own docblock asks for
  // blocks to be fetched separately once there is somewhere to fetch them.
  blocks: [],
});

/**
 * `index` is the position: the API returns weeks already ordered, so array
 * index IS the ordinal, and `weekLabel` derives `W.01` from it exactly as the
 * fixture's `relabel()` used to — except now nothing can forget to renumber,
 * because nothing stores the number.
 */
const toWeek = (dto: CurriculumWeekResponse, index: number): CurriculumWeek => ({
  id: dto.id,
  label: weekLabel(index),
  title: dto.title,
  items: dto.lectures.map(toLecture),
  published: dto.published,
  timing: weekTimingLabel(dto),
});

/** `scope: "faculty"` reads the same tree from one of the caller's own pathways. */
export const getCurriculum = cache(async function getCurriculum(
  slug: string,
  scope: ReadScope = "admin",
): Promise<CurriculumWeek[]> {
  const token = await getAuthCookie();
  const weeks = await serverFetch<CurriculumWeekResponse[]>(
    scopedPath(scope, path(slug, "curriculum")),
    { token },
  );
  return weeks.map(toWeek);
});

export interface LectureWithContext {
  item: WeekItem;
  weekTitle: string;
  pathwayTitle: string;
}

/**
 * One lecture and its content, plus the two titles the breadcrumb prints.
 *
 * Replaces both `getPathwayDetail` and `findWeekItem`, and folds the parent
 * titles into the one response rather than costing a second round trip.
 */
export const getLecture = cache(async function getLecture(
  slug: string,
  lectureId: string,
): Promise<LectureWithContext | null> {
  const dto = await nullOn404(
    serverFetch<LectureDetailResponse>(path(slug, `lectures/${encodeURIComponent(lectureId)}`), {
      token: await getAuthCookie(),
    }),
  );
  if (!dto) return null;
  return {
    item: {
      id: dto.id,
      title: dto.title,
      description: dto.description,
      blocks: dto.blocks.map(toBlock),
    },
    weekTitle: dto.weekTitle,
    pathwayTitle: dto.pathwayTitle,
  };
});
