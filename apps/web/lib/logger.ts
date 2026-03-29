import "server-only";
import pino from "pino";

const logger = pino({
  level:
    process.env.LOG_LEVEL ||
    (process.env.NODE_ENV === "production" ? "info" : "debug"),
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
