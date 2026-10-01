-- Two roles the Invite Users dialog has always offered and the database could
-- never store: Mentor and Moderator. Inviting one used to succeed against a
-- fixture and would have been a 23514 against this table.
--
-- They are storable now and grant nothing yet — no gate or screen checks them.
-- That is deliberate: the vocabulary is the admin's to assign before the
-- permissions exist, the way `instructor` existed before Faculty did.
--
-- Mirrored by hand in USER_ROLES (apps/backend/src/models/user.rs) and in
-- apps/frontend/lib/validation/admin-options.ts. Nothing ties those copies to
-- this literal: adding a role means changing all three.
ALTER TABLE users DROP CONSTRAINT users_roles_valid;

ALTER TABLE users ADD CONSTRAINT users_roles_valid
    CHECK (roles <@ ARRAY['student', 'instructor', 'admin', 'mentor', 'moderator']);
