import { redirect } from "next/navigation";
import { getAuthCookie } from "@/lib/auth";
import { landingPath, requireUser } from "@/lib/session";

/**
 * The single "where do I belong" resolver.
 *
 * `proxy.ts` sends an already-signed-in visitor here rather than to a
 * hardcoded section, because the edge holds an opaque cookie and cannot read
 * roles — so it cannot call `landingPath` itself. Routing that decision
 * through one place keeps the role-to-section mapping in `lib/session.ts`
 * alone.
 */
export default async function HomePage() {
  if (!(await getAuthCookie())) redirect("/login");
  redirect(landingPath(await requireUser()));
}
