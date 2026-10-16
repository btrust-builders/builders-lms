import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LandingPage } from "@/components/landing/landing-page";
import { getAuthCookie } from "@/lib/auth";
import { THEME_COOKIE, parseTheme } from "@/lib/landing-theme";
import { landingPath, requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: { absolute: "Btrust Builders — your Bitcoin builder workspace" },
  description:
    "Track your progress, submit your work, connect with your cohort, and move through the Btrust Builders program, all in one place.",
};

/**
 * The public landing page, and still the "where do I belong" resolver.
 *
 * A visitor without a session sees the landing page. A signed-in one never
 * does: `proxy.ts` sends an already-signed-in visitor on /login here rather
 * than to a hardcoded section, because the edge holds an opaque cookie and
 * cannot read roles — so it cannot call `landingPath` itself. Routing that
 * decision through one place keeps the role-to-section mapping in
 * `lib/session.ts` alone.
 */
export default async function HomePage() {
  if (await getAuthCookie()) redirect(landingPath(await requireUser()));
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return <LandingPage theme={theme} />;
}
