import "server-only";
import pino from "pino";
import { APP_ENV } from "@/lib/app-env";

const logger = pino({
  level:
    process.env.LOG_LEVEL ||
    (process.env.NODE_ENV === "production" ? "info" : "debug"),
  // Replaces pino's default { pid, hostname }: in a container the pid is
  // always the same and Railway already tags each line with its replica.
  // `env` is what tells staging and production apart in a shared log view.
  base: { service: "web", env: APP_ENV },
  ...(process.env.NODE_ENV !== "production"
    ? {
        transport: {
          target: "pino-pretty",
        },
      }
    : {}),
});

export function toError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

export default logger;
