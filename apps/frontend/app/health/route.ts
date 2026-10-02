/**
 * Railway's health check (`healthcheckPath` in railway.json).
 *
 * Not `/`: that always redirects — to /login, or to the visitor's section —
 * and Railway counts anything but a 200 as unhealthy. Not `/api/health`
 * either: that is the backend's, through the API proxy, and would hold a
 * frontend deploy hostage to the backend being up. This answers for this
 * server alone.
 */
export function GET() {
  return Response.json({ status: "ok" });
}
