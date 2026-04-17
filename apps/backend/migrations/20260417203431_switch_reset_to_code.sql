-- Widen password_reset_token_hash to hold argon2 hashes (~95 chars)
-- and invalidate any outstanding SHA256 hashes since the verification
-- scheme has changed.
ALTER TABLE users
    ALTER COLUMN password_reset_token_hash TYPE TEXT;

UPDATE users
SET password_reset_token_hash = NULL,
    password_reset_expires_at = NULL
WHERE password_reset_token_hash IS NOT NULL;

ALTER TABLE users
    ADD COLUMN password_reset_attempts INTEGER NOT NULL DEFAULT 0;
