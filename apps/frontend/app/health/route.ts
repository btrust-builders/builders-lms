/**
 * Railway's health check (`healthcheckPath` in railway.json).
 *
 * Not `/`: that is the landing page or a redirect to the visitor's section,
 * depends on the API for signed-in visitors, and Railway counts anything but
 * a 200 as unhealthy. Not `/api/health`
 * either: that is the backend's, through the API proxy, and would hold a
 * frontend deploy hostage to the backend being up. This answers for this
 * server alone.
 */
export function GET() {
  return Response.json({ status: "ok" });
}
