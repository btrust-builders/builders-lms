import "server-only";

export type AppEnv = "local" | "staging" | "production";

/**
 * Which deployment this server is, read at runtime. Not `NODE_ENV`: the
 * Dockerfile pins that to `production` for every image, so staging cannot be
 * told apart by it. Not `NEXT_PUBLIC_APP_ENV` either: that is inlined at build
 * time, and this decides what the server logs.
 *
 * An unset or unrecognised value falls back on `NODE_ENV`, and a production
 * build falls back to `production` — the strictest answer, so a forgotten
 * variable can never switch on staging's verbose logging in production.
 */
function resolveAppEnv(): AppEnv {
  // Trimmed, lowercased and `prod` accepted, as the backend's `AppEnv` parse
  // does, so one Railway value means the same to both services.
  const explicit = process.env.APP_ENV?.trim().toLowerCase();
  if (explicit === "local" || explicit === "staging") return explicit;
  if (explicit === "production" || explicit === "prod") return "production";
  return process.env.NODE_ENV === "production" ? "production" : "local";
}

export const APP_ENV: AppEnv = resolveAppEnv();
