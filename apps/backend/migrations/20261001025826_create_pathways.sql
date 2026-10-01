-- The pathway catalogue.
--
-- The LIST only. There are still no week, lecture, block or enrolment tables:
-- `/admin/pathways/[id]` and everything under it reads
-- `apps/frontend/lib/mock/pathways.ts`. This table backs the card grid and the
-- Create wizard, and nothing else.
--
-- `users.pathway` holds one of these slugs but is deliberately NOT a foreign
-- key yet, and the follow-up is wider than the data fix alone:
--
--   1. One existing row holds `bitcoin-protocol-development`, which is not in
--      the catalogue, so the constraint 23503s today. That is a data decision
--      — seed that pathway, or null the column.
--   2. `users.pathway` is VARCHAR(128) against this table's VARCHAR(60). The
--      FK is legal across the two, but the wider column can hold a value the
--      narrower one cannot, so they want reconciling in the same migration.
--   3. Narrowing it drags in `handlers::auth::PROFILE_FIELD_MAX_LENGTH`, which
--      is one 128 shared by every profile field. Without splitting it, a
--      61-character pathway passes the handler and 22001s from Postgres —
--      exactly the failure that constant exists to prevent.
--
-- All three belong in one migration, with ON UPDATE CASCADE. See tasks/todo.md.

CREATE TABLE pathways (
    -- The slug is the primary key, not a surrogate UUID. It is the identity
    -- everything already uses: the URL segment (/admin/pathways/<slug>), the
    -- cover filename (/images/pathways/<slug>.webp), and the value
    -- `users.pathway` stores. A UUID would be a second identifier that nothing
    -- joins on and no screen routes by — and `PathwayCard` links to
    -- /admin/pathways/${id}, so a UUID there would 404 every card.
    --
    -- The trade is that a rename becomes a PK update. Slugs are in bookmarks
    -- and in users.pathway, so they were effectively immutable already.
    --
    -- VARCHAR(60) mirrors the 60-char truncation in `slugify`
    -- (apps/frontend/lib/mock/slug.ts); the format CHECK below mirrors the rest
    -- of that function.
    slug VARCHAR(60) PRIMARY KEY,

    -- Widths are the bounds in `createPathwaySchema`
    -- (apps/frontend/lib/validation/pathways.ts). Bounded here as well as in
    -- the handler for the reason `name VARCHAR(255)` is: the schema owns the
    -- invariant so every writer is covered, and the Rust constant exists only
    -- to turn a 22001 into a 400.
    title       VARCHAR(80)  NOT NULL,
    -- NOT NULL with a '' default: the wizard's Brief Description is optional
    -- and zod defaults it to "", so the column never needs to tell "absent"
    -- from "empty".
    description VARCHAR(100) NOT NULL DEFAULT '',

    -- TEXT rather than VARCHAR(n): the CHECKs below are strictly tighter than
    -- any width, the same way `roles TEXT[]` carries only a CHECK.
    --
    -- Stored DISPLAY-CASED, not slugified. For these two the frontend's machine
    -- value IS the label — PATHWAY_LEVEL_OPTIONS is identityOptions(PATHWAY_LEVELS)
    -- — so lowercasing here would invent a second vocabulary and a label map
    -- that does not exist. Do not "tidy" these to 'beginner' / 'published'.
    level  TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Draft',

    -- The DECLARED duration, which is why it is not called `weeks`: a weeks
    -- table is coming for the curriculum and the two numbers are unrelated —
    -- Mastering Bitcoin declares 8 weeks and its fixture curriculum has 5.
    -- The queries alias this back to `weeks` so the wire matches
    -- `Pathway.weeks` in lib/types/pathways.ts.
    duration_weeks INTEGER NOT NULL,

    modes TEXT[] NOT NULL,

    -- Nullable, and load-bearing rather than lazy: the six seeded rows derive
    -- '/images/pathways/<slug>.webp', but a pathway created through the wizard
    -- has no uploaded file, and NULL is what makes PathwayCover draw its
    -- initials tile instead of a broken <img>. TEXT, not VARCHAR(n): it will
    -- hold an object-storage URL once uploads exist.
    cover_url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Mirrors `slugify`: lowercase alphanumerics in hyphen-separated runs, no
    -- leading, trailing or doubled hyphen. Route-agnostic and permanent —
    -- unlike the reserved-word list, which is a property of the Next.js routes
    -- and so lives in Rust (models/pathway.rs RESERVED_SLUGS). A CHECK there
    -- would make renaming a route a database migration.
    CONSTRAINT pathways_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),

    CONSTRAINT pathways_level_valid CHECK (
        level IN ('Beginner', 'Intermediate', 'Int./Adv.', 'Advanced', 'All Levels')),
    CONSTRAINT pathways_status_valid CHECK (
        status IN ('Published', 'Draft', 'Archived')),

    -- Both halves, mirroring users_roles_not_empty + users_roles_valid. Note
    -- `<@` does not forbid duplicates — {live-cohort,live-cohort} passes, just
    -- as it does for roles — so the handler canonicalises the array.
    CONSTRAINT pathways_modes_not_empty CHECK (cardinality(modes) > 0),
    CONSTRAINT pathways_modes_valid CHECK (modes <@ ARRAY['live-cohort', 'self-paced']),

    -- MIN_DURATION_WEEKS / MAX_DURATION_WEEKS in
    -- apps/frontend/lib/validation/pathway-options.ts.
    CONSTRAINT pathways_duration_weeks_valid CHECK (duration_weeks BETWEEN 1 AND 52)
);

-- No secondary indexes. The table holds six rows, the only query is an
-- unfiltered ORDER BY, and Search and Filter on the index page are drawn
-- disabled. Add one when there is a WHERE clause to serve.
