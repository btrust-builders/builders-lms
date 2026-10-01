export const AUTH_COOKIE = "auth_token";
export const PASSWORD_MIN_LENGTH = 5;
export const PASSWORD_MAX_LENGTH = 50;
/**
 * Minimum length for NEW passwords set through onboarding, per the design's
 * "8+ Characters" rule (Figma node 12489:71092).
 *
 * Deliberately separate from PASSWORD_MIN_LENGTH above, which mirrors the
 * backend floor and is what `login` checks. Raising that one would lock out
 * every existing account with a 5-character password.
 */
export const PASSWORD_POLICY_MIN_LENGTH = 8;
