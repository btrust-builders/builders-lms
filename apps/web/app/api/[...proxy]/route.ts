import { NextRequest } from "next/server";
import logger from "@/lib/logger";

const API_URL = process.env.API_URL || "http://localhost:3001";

const FORWARDED_HEADERS = ["authorization", "content-type", "accept", "x-request-id"];

async function handler(req: NextRequest) {
  const path = req.nextUrl.pathname.replace(/^\/api/, "");
  const url = `${API_URL}${path}${req.nextUrl.search}`;

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = req.headers.get(name);
    if (value) headers.set(name, value);
  }

  try {
    const res = await fetch(url, {
      method: req.method,
      headers,
      body: req.method !== "GET" ? await req.text() : undefined,
    });

    return new Response(res.body, { status: res.status, headers: res.headers });
  } catch (err) {
    logger.error({ err: err instanceof Error ? err : new Error(String(err)), url }, "proxy: backend unreachable");
    return new Response(JSON.stringify({ error: "Backend unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
