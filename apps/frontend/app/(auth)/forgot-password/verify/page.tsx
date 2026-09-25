import { VerifyCodeForm } from "@/components/auth/verify-code-form";
import { resendResetCode, verifyResetCode } from "@/app/actions/auth";
import { requireParams, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Password reset" };

/** Password Reset code entry — Figma node 12489:70910. */
export default async function VerifyResetCodePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { email } = await requireParams(searchParams, ["email"], "/forgot-password");
  return (
    <VerifyCodeForm
      action={verifyResetCode}
      resendAction={resendResetCode}
      email={email}
    />
  );
}
