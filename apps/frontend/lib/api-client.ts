import "server-only";
import { APP_ENV } from "@/lib/app-env";
import logger, { toError } from "@/lib/logger";

export const SERVER_API_BASE = process.env.API_URL || "http://localhost:3001";

// undici defaults to a 300s timeout, so without this a hung API pins every
// server render — including /admin and /dashboard — for five minutes.
export const REQUEST_TIMEOUT_MS = 5000;

// Request and response bodies, one line per call. They carry learner records,
// so staging must opt in and production refuses outright, whatever is set.
const LOG_BODIES =
  APP_ENV === "local"
    ? process.env.LOG_API_BODIES !== "false"
    : APP_ENV === "staging" && process.env.LOG_API_BODIES === "true";
const BODY_LOG_LIMIT = 4000;
const CREDENTIAL_KEY = /pass(word)?|token|secret|authorization|^code$/i;

/**
 * Everything serverFetch has already logged — callers must not log it again.
 * Test for this, not `ApiError`, to skip the log: a timeout or a body that is
 * not JSON is logged too, and is not an `ApiError`.
 */
export class ApiFailure extends Error {
  constructor(
    message: string,
    // The id `serverFetch` sent, so a caller can name the call the backend logged.
    public requestId: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
  }
}

/** The API answered, with a non-2xx status. */
export class ApiError extends ApiFailure {
  constructor(
    public status: number,
    message: string,
    requestId: string,
  ) {
    super(message, requestId);
  }
}

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, v]) => [key, CREDENTIAL_KEY.test(key) ? "[redacted]" : redact(v)]),
    );
  }
  return value;
}

/**
 * A body as it may appear in a log line. Redacted before truncation, so a
 * cut can never leave half a password behind its key. A body that is not JSON
 * is not logged at all: there are no keys to redact by.
 */
function bodyForLog(body: unknown): unknown {
  if (body === undefined || body === null || body === "") return undefined;
  if (typeof body !== "string") return "[non-JSON body]";
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return "[non-JSON body]";
  }
  const redacted = redact(parsed);
  const json = JSON.stringify(redacted);
  return json.length > BODY_LOG_LIMIT ? `${json.slice(0, BODY_LOG_LIMIT)}… (truncated)` : redacted;
}

/**
 * Which router a shared read goes through: the admin one, or its faculty
 * mirror under `/faculty/…` — the same response behind a different gate (the
 * admin router owns the bare paths, and axum will not mount one twice).
 */
export type ReadScope = "admin" | "faculty";

export const scopedPath = (scope: ReadScope, path: string) =>
  scope === "faculty" ? `/faculty${path}` : path;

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
  const method = (fetchOptions.method ?? "GET").toUpperCase();
  // The backend adopts this id and echoes it, so one id finds both sides of
  // a call in the logs.
  const requestId = crypto.randomUUID();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
    "x-request-id": requestId,
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  // serverFetch owns the logging of API failures: every one is logged here,
  // once, with the id the backend logged too, and thrown as an `ApiFailure`.
  // Callers log only what an API call cannot see. The fields are named as the
  // backend names its span fields, so one `@http_path` filter finds both —
  // pathname only, as the backend logs it: the query can carry what an admin
  // typed into a search (`/users?q=…`), which has no place in a failure log.
  const log = logger.child({
    request_id: requestId,
    http_method: method,
    http_path: path.split("?")[0],
  });

  let res: Response;
  let text: string;
  try {
    res = await fetch(`${SERVER_API_BASE}${path}`, {
      ...fetchOptions,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    // Read inside the try: the timeout covers the body too, and a stall
    // mid-body is the same outage as one before the headers.
    text = await res.text();
  } catch (err) {
    log.error({ err: toError(err), ms: elapsed() }, "API request threw");
    throw new ApiFailure("API request threw", requestId, { cause: err });
  }
  const ms = elapsed();

  if (LOG_BODIES) {
    log.info(
      { status: res.status, ms, request: bodyForLog(fetchOptions.body), response: bodyForLog(text) },
      "API response",
    );
  }
  if (!res.ok) {
    // A 5xx is the API failing. A 4xx is usually an outcome the caller
    // expects and maps — a 404 shown as "no longer exists" — so it is a warn.
    if (res.status >= 500) log.error({ status: res.status, ms }, "API request failed");
    else log.warn({ status: res.status, ms }, "API request failed");
    throw new ApiError(res.status, `API error: ${res.status}`, requestId);
  }
  // A 204 has no body, and `JSON.parse` on an empty one throws. Without this
  // every endpoint that correctly answers "done, nothing to say" — the
  // deletes, the lecture-content PUT — reports failure after succeeding,
  // which is worse than failing: the caller retries work that already landed.
  // Typed as `T` because callers of a 204 endpoint ask for `void`.
  if (res.status === 204) return undefined as T;
  try {
    return JSON.parse(text);
  } catch (err) {
    log.error({ err: toError(err), status: res.status, ms }, "API response was not JSON");
    throw new ApiFailure("API response was not JSON", requestId, { cause: err });
  }
}
