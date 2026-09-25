-- Profile details collected by the onboarding wizard.
--
-- All nullable: users created through the OAuth path (handlers/oauth.rs) never
-- supply them, and existing rows predate the wizard.
--
-- Stored as the raw machine values the frontend already holds, not display
-- labels: ISO 3166-1 alpha-2 for country, an IANA zone for timezone, and slugs
-- for pathway and engagement mode. Rendering them is a frontend concern.
--
-- Bounded here rather than only in the handler, matching how `name VARCHAR(255)`
-- works: the schema owns the invariant so every writer is covered, and the Rust
-- constant exists only to turn a 22001 into a 400. A handler-only bound would
-- protect exactly one code path.
--
-- One ALTER, six ADD COLUMNs: a single catalog update and lock. No DEFAULT, so
-- this is metadata-only on PG11+ and does not rewrite the table.
ALTER TABLE users
    ADD COLUMN pathway         VARCHAR(128),
    ADD COLUMN engagement_mode VARCHAR(128),
    ADD COLUMN country         VARCHAR(128),
    ADD COLUMN timezone        VARCHAR(128),
    ADD COLUMN github_handle   VARCHAR(128),
    ADD COLUMN discord_handle  VARCHAR(128);

-- engagement_mode is a closed set of two values, so constrain it the way
-- `roles` is (users_roles_valid). pathway is deliberately left unconstrained:
-- the slug list is expected to move behind a pathways table, and a CHECK would
-- mean a migration per pathway in the meantime.
ALTER TABLE users
    ADD CONSTRAINT users_engagement_mode_valid
    CHECK (engagement_mode IS NULL OR engagement_mode IN ('live-cohort', 'self-paced'));
