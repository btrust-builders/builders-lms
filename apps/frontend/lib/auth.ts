import { cookies } from "next/headers";
import { AUTH_COOKIE } from "@/lib/constants";

const SEVEN_DAYS = 60 * 60 * 24 * 7;

/**
 * @param remember When false, `maxAge` is omitted so the browser treats this
 *   as a session cookie and drops it on close. This is what the login screen's
 *   "Remember login details" checkbox controls (Figma node 12489:70744);
 *   the backend has no session-length concept, so lifetime is decided here.
 *   Defaults to true so every other caller keeps the previous behaviour.
 */
export async function setAuthCookie(token: string, remember = true) {
  (await cookies()).set(AUTH_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    ...(remember ? { maxAge: SEVEN_DAYS } : {}),
    path: "/",
  });
}

export async function getAuthCookie(): Promise<string | undefined> {
  return (await cookies()).get(AUTH_COOKIE)?.value;
}

export async function clearAuthCookie() {
  (await cookies()).delete(AUTH_COOKIE);
}
