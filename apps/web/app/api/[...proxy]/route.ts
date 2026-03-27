import { NextRequest } from "next/server";

const API_URL = process.env.API_URL || "http://localhost:3001";

async function handler(req: NextRequest) {
  const path = req.nextUrl.pathname.replace(/^\/api/, "");
  const url = `${API_URL}${path}${req.nextUrl.search}`;

  const res = await fetch(url, {
    method: req.method,
    headers: req.headers,
    body: req.method !== "GET" ? await req.text() : undefined,
  });

  return new Response(res.body, {
    status: res.status,
    headers: res.headers,
  });
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
