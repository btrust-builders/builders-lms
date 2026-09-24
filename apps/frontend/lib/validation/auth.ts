import { z } from "zod";
import { passwordField } from "@/lib/validation/password";
import { PASSWORD_MIN_LENGTH } from "@/lib/constants";

/** Login — Figma nodes 12489:70744 (student) and 70781 (admin). */
export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  // Deliberately the backend floor, not the 8-character policy: existing
  // accounts may have shorter passwords and must still be able to log in.
  password: z.string().min(PASSWORD_MIN_LENGTH, "Enter your password"),
  remember: z.boolean(),
});

/** Forgot Password? — Figma nodes 12489:70818 and 70864. */
export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email address"),
});

/** Password Reset code entry — Figma nodes 12489:70910 and 70954. */
export const verifyCodeSchema = z.object({
  email: z.email("Enter a valid email address"),
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
});

/** Set New Password / Set Your Password — Figma nodes 12489:70998, 71045, 71132. */
export const resetPasswordSchema = z
  .object({
    email: z.email("Enter a valid email address"),
    code: z.string().regex(/^\d{6}$/, "Invalid or expired code. Please request a new one."),
    password: passwordField,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
