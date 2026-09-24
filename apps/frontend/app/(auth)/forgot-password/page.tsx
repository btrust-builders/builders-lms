import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { forgotPassword } from "@/app/actions/auth";
import { one, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Forgot password" };

/** Forgot Password? — Figma node 12489:70818. */
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;

  return (
    <ForgotPasswordForm
      action={forgotPassword}
      defaultEmail={one(params, "email") ?? ""}
    />
  );
}
