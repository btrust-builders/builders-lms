-- Initial schema.
--
-- Squashed from the four migrations that built it, which are equivalent to this
-- file on a fresh database:
--
--   20260328000000_create_users
--   20260331100000_add_oauth              password_hash became nullable
--   20260417203431_switch_reset_to_code   reset hash widened, attempts added
--   20260925002533_add_user_profile_fields
--
-- Social login was removed afterwards. `add_oauth` is still named above because
-- it is what happened, but only its `password_hash` nullability survives here —
-- the `oauth_accounts` table it created was dropped with the feature. Editing
-- this file rather than adding a migration means every database that already
-- recorded this version needs its stored checksum repaired; see tasks/todo.md.
--
-- The one thing that did NOT survive the squash is the data step in
-- switch_reset_to_code, which nulled outstanding SHA256 reset hashes when the
-- verification scheme changed to argon2. There are no rows to fix on a fresh
-- database, so it has no equivalent here.
--
-- Column ORDER matches what the four produced: `ALTER TABLE ADD COLUMN`
-- appends, so `created_at`/`updated_at` land in the middle rather than at the
-- end. Nothing in the codebase depends on ordinal position — every query names
-- its columns — but matching it makes the squash provably a no-op against a
-- schema dump rather than merely equivalent.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    -- Nullable: a row may legitimately have no password — a seeded fixture, or
    -- a hash cleared by hand. Login refuses such a row outright, so its only
    -- way in is the /auth/forgot-password reset flow, which resolves by email
    -- and needs no existing password.
    password_hash VARCHAR(255),
    roles TEXT[] NOT NULL DEFAULT '{student}',

    -- TEXT, not VARCHAR(64): these hold argon2 hashes (~95 chars), not the
    -- SHA256 digests the column was first sized for.
    password_reset_token_hash TEXT,
    password_reset_expires_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    password_reset_attempts INTEGER NOT NULL DEFAULT 0,

    -- Profile details collected by the onboarding wizard.
    --
    -- All nullable: rows predating the onboarding wizard do not have them.
    --
    -- Stored as the raw machine values the frontend already holds, not display
    -- labels: ISO 3166-1 alpha-2 for country, an IANA zone for timezone, and
    -- slugs for pathway and engagement mode. Rendering them is a frontend
    -- concern.
    --
    -- Bounded here rather than only in the handler, matching how
    -- `name VARCHAR(255)` works: the schema owns the invariant so every writer
    -- is covered, and the Rust constant exists only to turn a 22001 into a 400.
    -- A handler-only bound would protect exactly one code path.
    pathway         VARCHAR(128),
    engagement_mode VARCHAR(128),
    country         VARCHAR(128),
    timezone        VARCHAR(128),
    github_handle   VARCHAR(128),
    discord_handle  VARCHAR(128),

    CONSTRAINT users_roles_not_empty CHECK (cardinality(roles) > 0),
    CONSTRAINT users_roles_valid CHECK (roles <@ ARRAY['student','instructor','admin']),
    -- engagement_mode is a closed set of two values, so it is constrained the
    -- way `roles` is. pathway is deliberately left unconstrained: the slug list
    -- is expected to move behind a pathways table, and a CHECK would mean a
    -- migration per pathway in the meantime.
    CONSTRAINT users_engagement_mode_valid
        CHECK (engagement_mode IS NULL OR engagement_mode IN ('live-cohort', 'self-paced'))
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_password_reset_token_hash ON users(password_reset_token_hash)
    WHERE password_reset_token_hash IS NOT NULL;
