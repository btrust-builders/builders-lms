-- The role the product calls "Faculty" was stored as `instructor`: it predates
-- the designs, and every screen, table (`cohort_faculty`) and type since has
-- said faculty. One word end to end now. The earlier migrations still say
-- `instructor`; they are applied, and an applied file is frozen, comments
-- included, so they stay as history.
--
-- The CHECK forbids `faculty` until it is replaced, so: drop it, rewrite the
-- rows, re-add it. Mirrored by hand in USER_ROLES (apps/backend/src/models/user.rs)
-- and in apps/frontend/lib/validation/admin-options.ts.
ALTER TABLE users DROP CONSTRAINT users_roles_valid;

UPDATE users SET roles = array_replace(roles, 'instructor', 'faculty')
 WHERE 'instructor' = ANY(roles);

ALTER TABLE users ADD CONSTRAINT users_roles_valid
    CHECK (roles <@ ARRAY['student', 'faculty', 'admin', 'mentor', 'moderator']);

-- The seeded local test account follows its role. Renamed here rather than in
-- the seed because the seed only ever inserts what is missing: it would add
-- faculty@example.com beside the old row instead of replacing it. A no-op
-- wherever the seed never ran (production): example.com is reserved and
-- unroutable, so no real user has the address.
UPDATE users SET email = 'faculty@example.com', name = 'Fiona Faculty'
 WHERE email = 'instructor@example.com'
   AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'faculty@example.com');
