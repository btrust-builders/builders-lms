-- The pathway detail page's Overview tab.
--
-- The last of apps/frontend/lib/mock/pathways.ts. Seven collections were
-- fixtures: objectives, eligibility, external links, live sessions, pacing,
-- breakout groups and faculty. After this only the three alert tiles and the
-- header's completion rate are invented, and those are figures rather than
-- content — they need a completion instant, which is the next migration.
--
-- No applied migration is touched, not even a comment: sqlx checksums the raw
-- file bytes, so editing one breaks every boot with VersionMismatch.

-- ---------------------------------------------------------------------------
-- Objectives and eligibility: TEXT[] columns, not tables.
--
-- Both are ordered lists of short strings that an editor replaces wholesale,
-- and `users.roles TEXT[]` is the precedent. A table would buy per-row
-- addressing that nothing asks for — the wizard posts the whole list and the
-- (disabled) Edit button will do the same.
--
-- Both hang off `pathways` rather than being keyed by mode. Objectives are
-- plainly per-pathway: the fixture hands the same four to both modes.
-- Eligibility renders only on the self-paced tab, but the card is titled
-- "Live Cohort Eligibility Requirements" — it states what the PATHWAY asks of
-- someone moving up into its live cohort, so it is a property of the pathway
-- that one mode happens to show.
--
-- The cardinality CHECKs mirror createPathwaySchema's `.max(20)`. Element
-- length stays in the handler, as it already is for every other string field.
ALTER TABLE pathways
    ADD COLUMN objectives TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN eligibility TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE pathways
    ADD CONSTRAINT pathways_objectives_bounded
        CHECK (cardinality(objectives) <= 20),
    ADD CONSTRAINT pathways_eligibility_bounded
        CHECK (cardinality(eligibility) <= 20);

COMMENT ON COLUMN pathways.eligibility IS
    'What this pathway asks of a self-paced learner moving up into its live '
    'cohort. Rendered on the self-paced Overview tab only, but a property of '
    'the pathway, not of the mode.';

-- ---------------------------------------------------------------------------
-- External links.
--
-- `kind` is stored; the button caption is NOT. "Open channel" / "Join call" /
-- "Open link" is a pure function of the kind, and the frontend's
-- EXTERNAL_LINK_KINDS was already that lookup written out — storing the answer
-- as well as the question is two sources for one fact.
--
-- `url` is nullable because the fixture had no URL at all and every action
-- button is drawn disabled. The menu mints a link with a NULL url and the
-- handle "Not set"; the button stays disabled while the url is null. That is a
-- disabled control with a reason that can resolve, rather than one that cannot.
--
-- Keyed on (pathway, mode): the two modes carry genuinely different links —
-- live cohort has one community channel, self-paced has three including office
-- hours.
CREATE TABLE pathway_external_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,
    mode VARCHAR(128) NOT NULL,

    -- No UNIQUE, for the reason pathway_weeks.position spells out at length.
    position INTEGER NOT NULL DEFAULT 0,

    kind VARCHAR(32) NOT NULL,
    title VARCHAR(120) NOT NULL,

    -- Overloaded in the design: sometimes an identifier ("Nostrdev-team"),
    -- sometimes a schedule sentence ("Thursdays, 4:00-5:00 PM GMT • Details").
    -- Kept as the free text it is drawn as rather than split into fields the
    -- comp gives no way to edit.
    handle VARCHAR(120) NOT NULL DEFAULT '',
    url TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_external_links_mode_valid
        CHECK (mode IN ('live-cohort', 'self-paced')),
    CONSTRAINT pathway_external_links_kind_valid
        CHECK (kind IN ('discord', 'video-call', 'other')),
    CONSTRAINT pathway_external_links_position_valid CHECK (position >= 0)
);

CREATE INDEX idx_pathway_external_links_scope
    ON pathway_external_links(pathway_slug, mode, position, created_at, id);

-- ---------------------------------------------------------------------------
-- Sessions: ONE table for both the Live Sessions card and the Pacing guide.
--
-- They are the same six topics in two costumes. Strip "Session N: " from the
-- live titles and they are the pacing titles, character for character. What
-- differs is how the time is shown: live cohort draws an absolute Thursday,
-- self-paced draws "N week after start date". Two tables would store those six
-- titles twice and give a rename two places to go wrong.
--
-- `publish_by` switches between the two forms, exactly as it does on
-- pathway_weeks, and the timing columns are the same shape for the same
-- reasons — a wall-clock date plus a named zone is not an instant, and
-- collapsing it loses the zone and freezes an offset against a future DST rule.
--
-- days_after_START, not days_after_enrolment. The fixture says "after start
-- date" and pathway_weeks' column means something else; one name for two
-- anchors is how they come to be confused.
CREATE TABLE pathway_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,
    mode VARCHAR(128) NOT NULL,

    position INTEGER NOT NULL DEFAULT 0,
    title VARCHAR(160) NOT NULL,

    publish_by VARCHAR(16) NOT NULL DEFAULT 'date',
    starts_on DATE,
    starts_at TIME,
    ends_at TIME,
    timezone VARCHAR(64) NOT NULL DEFAULT '',        -- IANA id
    timezone_label VARCHAR(120) NOT NULL DEFAULT '', -- "(GMT+01:00) Africa/Lagos"
    days_after_start INTEGER,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_sessions_mode_valid
        CHECK (mode IN ('live-cohort', 'self-paced')),
    CONSTRAINT pathway_sessions_position_valid CHECK (position >= 0),
    CONSTRAINT pathway_sessions_publish_by_valid
        CHECK (publish_by IN ('date', 'days')),
    CONSTRAINT pathway_sessions_days_valid
        CHECK (days_after_start IS NULL OR days_after_start BETWEEN 0 AND 365),
    -- The two forms are exclusive: a session scheduled by date has no offset,
    -- and one scheduled by offset has no date. Without this a row can satisfy
    -- both renderers with different answers.
    CONSTRAINT pathway_sessions_schedule_shape CHECK (
        CASE publish_by
            WHEN 'days' THEN days_after_start IS NOT NULL AND starts_on IS NULL
            WHEN 'date' THEN days_after_start IS NULL
            ELSE FALSE
        END
    ),
    -- An end before a start is a typo the renderer would print verbatim.
    CONSTRAINT pathway_sessions_times_ordered
        CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX idx_pathway_sessions_scope
    ON pathway_sessions(pathway_slug, mode, position, created_at, id);

-- ---------------------------------------------------------------------------
-- Breakout groups.
--
-- The member COUNT is not stored. enrolments.homegroup already holds which
-- group each learner is in, so a count column would be a second answer to a
-- question the rows already answer — the fixture's 4/3/5 were literals over a
-- roster that had none of them.
--
-- The join is by NAME, not by FK, which the enrolments migration already
-- anticipated ("lib/mock/groups.ts joins groups to learners by this name").
-- A real FK is blocked by enrolments.homegroup's `DEFAULT ''`: an unassigned
-- learner holds the empty string, which is not a group. Narrowing that column
-- to NULL-means-unassigned and adding the composite FK goes on the same list
-- as the users.pathway FK.
--
-- Schedule is structured, not the comp's "Thu, Jun 14 • 4:00-5:00 PM" string.
-- Every display string the fixtures stored is rendered at read time now; this
-- is the last of them.
CREATE TABLE pathway_groups (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,
    mode VARCHAR(128) NOT NULL,

    name VARCHAR(120) NOT NULL,

    meets_on DATE,
    starts_at TIME,
    ends_at TIME,
    -- The label only, which is what the card prints. Sessions keep the IANA id
    -- too because a scheduler will need their instant; a group's slot has no
    -- such reader, and a second column could only drift from this one.
    timezone_label VARCHAR(120) NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- UNIQUE because the name IS the join key to enrolments.homegroup. Two
    -- groups called "Homegroup A" would make a learner's membership ambiguous.
    CONSTRAINT pathway_groups_name_unique UNIQUE (pathway_slug, mode, name),
    CONSTRAINT pathway_groups_mode_valid
        CHECK (mode IN ('live-cohort', 'self-paced')),
    CONSTRAINT pathway_groups_name_present CHECK (name <> ''),
    CONSTRAINT pathway_groups_times_ordered
        CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);

-- ---------------------------------------------------------------------------
-- Faculty: an ASSIGNMENT of a user to a pathway, not a second people table.
--
-- The frontend had already split it this way without a database to put it in:
-- lib/data/faculty.ts is a people table in miniature (id, name, job title) and
-- Cohort.facultyIds is a join row in miniature. The one thing said to block
-- using `users` was the free-text job title — "Bitcoin Developer" — which
-- users.roles (CHECKed to three values) cannot hold. As an assignment column
-- it has a home, and the fourth parallel notion of "a person with a role"
-- goes away: a faculty member is a user with the `instructor` role.
--
-- UNIQUE on (user_id, pathway_slug) WITHOUT mode, matching enrolments: someone
-- assigned twice to one pathway would be counted twice on the card.
CREATE TABLE pathway_faculty (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,
    mode VARCHAR(128) NOT NULL,

    -- The job title the card prints, per assignment. Free text on purpose: the
    -- design shows "Faculty", "Bitcoin Developer" and "Developer Advocate",
    -- which is not a vocabulary anything owns yet.
    role VARCHAR(120) NOT NULL DEFAULT 'Faculty',
    status VARCHAR(16) NOT NULL DEFAULT 'Active',
    added_on DATE NOT NULL DEFAULT CURRENT_DATE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_faculty_user_pathway_unique UNIQUE (user_id, pathway_slug),
    CONSTRAINT pathway_faculty_mode_valid
        CHECK (mode IN ('live-cohort', 'self-paced')),
    -- Capitalised, because these are the design's own words and the frontend
    -- renders them directly — same call as pathways.status.
    CONSTRAINT pathway_faculty_status_valid
        CHECK (status IN ('Active', 'Inactive'))
);

CREATE INDEX idx_pathway_faculty_scope
    ON pathway_faculty(pathway_slug, mode, added_on DESC, created_at, id);
