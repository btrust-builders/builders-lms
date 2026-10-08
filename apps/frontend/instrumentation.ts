import type { Instrumentation } from "next";

/**
 * Every uncaught server error — render, route handler, action, proxy — as one
 * JSON line in the same stream as everything else. Next still prints its own
 * plain-text stack to stderr first (no supported switch turns that off), so
 * filter on `@message:"unhandled server error"` rather than counting stderr.
 *
 * Next loads this file in every runtime. pino is Node-only, so it is imported
 * lazily behind the runtime check, which the edge bundle compiles away.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { default: logger } = await import("@/lib/logger");
  logger.error(
    {
      err,
      // Pathname only: /set-password and /forgot-password/reset carry a live
      // one-time code in the query, and it must never reach the logs.
      path: request.path.split("?")[0],
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
      renderSource: context.renderSource,
    },
    "unhandled server error",
  );
};
