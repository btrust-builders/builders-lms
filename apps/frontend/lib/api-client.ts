import "server-only";
import logger from "@/lib/logger";

const SERVER_API_BASE = process.env.API_URL || "http://localhost:3001";

// undici defaults to a 300s timeout, so without this a hung API pins every
// server render — including /admin and /dashboard — for five minutes.
const REQUEST_TIMEOUT_MS = 5000;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/**
 * A read whose 404 means "no such record": `null` for that, rethrown for
 * anything else. A 500 or a timeout means the API is unwell, not that the
 * record is missing, and letting those reach `notFound()` would render a
 * confident "this does not exist" over an outage.
 */
export async function nullOn404<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function serverFetch<T>(
  path: string,
  options?: RequestInit & { token?: string },
): Promise<T> {
  const { token, ...fetchOptions } = options || {};
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const res = await fetch(`${SERVER_API_BASE}${path}`, {
    ...fetchOptions,
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) {
    logger.warn({ status: res.status, path }, "API request failed");
    throw new ApiError(res.status, `API error: ${res.status}`);
  }
  // A 204 has no body, and `res.json()` on an empty one throws. Without this
  // every endpoint that correctly answers "done, nothing to say" — the
  // deletes, the lecture-content PUT — reports failure after succeeding,
  // which is worse than failing: the caller retries work that already landed.
  // Typed as `T` because callers of a 204 endpoint ask for `void`.
  if (res.status === 204) return undefined as T;
  return res.json();
}
