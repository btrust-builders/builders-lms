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
  return res.json();
}
