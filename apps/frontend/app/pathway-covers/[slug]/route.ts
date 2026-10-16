import { REQUEST_TIMEOUT_MS, SERVER_API_BASE } from "@/lib/api-client";
import logger, { toError } from "@/lib/logger";
import { isPathwaySlug } from "@/lib/validation/pathway-options";

const FORWARDED_HEADERS = ["content-type", "cache-control", "x-content-type-options"];

/**
 * Serves an uploaded pathway cover — the URL `pathways.cover_url` points at.
 *
 * Not the `/api/v1` rewrite, whose destination is fixed when the image is
 * built, and not `app/api/[...proxy]`, which reads bodies as text and would
 * corrupt the bytes. Outside `/api`, so neither touches it. The backend's
 * endpoint is public, so no cookie is forwarded.
 *
 * `?v=` is passed on, and the backend decides the caching from it: immutable
 * only when it names the version stored now, `no-cache` otherwise. So a stale
 * or missing version can never be cached for a year.
 */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Checked before it reaches the API path, so nothing odd is forwarded.
  if (!isPathwaySlug(slug)) return new Response(null, { status: 404 });

  const version = new URL(req.url).searchParams.get("v");
  const path = `/catalogue/pathways/${encodeURIComponent(slug)}/cover`;
  const upstream = version && /^\d+$/.test(version) ? `${path}?v=${version}` : path;
  let res: Response;
  try {
    res = await fetch(`${SERVER_API_BASE}${upstream}`, {
      // Not kept server-side: the browser holds the versioned copy, and a
      // fresh read keeps the backend's caching decision the only one.
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    logger.error({ err: toError(err), http_path: path }, "pathway cover: backend unreachable");
    return new Response(null, { status: 502 });
  }

  if (res.status === 404) return new Response(null, { status: 404 });
  if (!res.ok) {
    logger.error({ status: res.status, http_path: path }, "pathway cover: backend failed");
    return new Response(null, { status: 502 });
  }

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(res.body, { status: 200, headers });
}
