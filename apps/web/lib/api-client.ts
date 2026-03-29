import "server-only";
import logger from "@/lib/logger";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "/api/v1";

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

const SERVER_API_BASE = process.env.API_URL || "http://localhost:3001";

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
  });
  if (!res.ok) {
    logger.warn({ status: res.status, path }, "API request failed");
    throw new ApiError(res.status, `API error: ${res.status}`);
  }
  return res.json();
}
