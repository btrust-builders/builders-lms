import { z } from "zod";
import { PASSWORD_MAX_LENGTH, PASSWORD_POLICY_MIN_LENGTH } from "@/lib/constants";
import {
  unmetPasswordRules,
  type PasswordRuleId,
} from "@/lib/validation/password-rules";

export { PASSWORD_RULES, unmetPasswordRules } from "@/lib/validation/password-rules";

const FAILURE_MESSAGES: Record<PasswordRuleId, string> = {
  lowercase: "Password must contain a lowercase letter",
  uppercase: "Password must contain an uppercase letter",
  digit: "Password must contain a number",
  symbol: "Password must contain a symbol",
  length: `Password must be at least ${PASSWORD_POLICY_MIN_LENGTH} characters`,
};

export const passwordField = z
  .string()
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .superRefine((value, ctx) => {
    for (const rule of unmetPasswordRules(value)) {
      ctx.addIssue({ code: "custom", message: FAILURE_MESSAGES[rule.id] });
    }
  });
