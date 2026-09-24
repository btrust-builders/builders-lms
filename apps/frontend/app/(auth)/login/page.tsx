import { LoginForm } from "@/components/auth/login-form";
import { one, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Login" };

/** Login — Figma node 12489:70744. */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  return (
    <LoginForm
      title="Login to Btrust Builders Portal"
      description="Welcome back to your Btrust Builders portal. Enter your login details to access your dashboard."
      forgotPasswordHref="/forgot-password"
      oauthFailed={one(params, "error") === "oauth_failed"}
    />
  );
}
