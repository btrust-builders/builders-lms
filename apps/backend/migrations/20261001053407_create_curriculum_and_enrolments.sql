-- Curriculum (weeks -> lectures -> blocks) and enrolments.
--
-- Everything under /admin/pathways/[id] read apps/frontend/lib/mock/pathways.ts
-- before this. The Overview tab still does: objectives, breakout groups,
-- faculty, live sessions, eligibility and pacing have no tables yet, and nor
-- does ModeStats. Only Curriculum and Learners moved.
--
-- UUID primary keys here, unlike `pathways`. That table's slug is a natural key
-- because it is the URL segment, the cover filename and the value users.pathway
-- stores. None of that transfers: a week's `label` is derived from position,
-- its position is mutable, and all five seeded titles are literally
-- "Week Title". A UUID also lets /admin/pathways/<slug>/content/<itemId> — a
-- route with no week segment — resolve in one indexed lookup.

CREATE TABLE pathway_weeks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- ON UPDATE CASCADE because the slug is the key and a rename must not
    -- orphan a curriculum. The pathways migration already notes the deferred
    -- users.pathway FK wants the same; doing it here means one less thing in
    -- that follow-up.
    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,

    -- Deliberately NOT UNIQUE per (pathway, position). Every insert-after
    -- shifts a tail, and a unique index is checked per row as the UPDATE
    -- proceeds, so `SET position = position + 1` can raise 23505 on a
    -- transient collision even when the final state is unique — unless the
    -- constraint is DEFERRABLE, which then needs SET CONSTRAINTS ceremony in
    -- every handler. A duplicate position is an ordering ambiguity, not an
    -- integrity failure, unlike a duplicate slug which is a wrong page.
    -- Reads use ORDER BY position, created_at, id, which is a total order.
    -- Gaps are fine and deletes do not renumber: the "W.01" label is derived
    -- from array index at render time (weekLabel in lib/types/pathways.ts).
    position INTEGER NOT NULL,

    -- Widths are weekSchema's bounds in lib/validation/pathways.ts.
    title VARCHAR(100) NOT NULL,
    -- The column the wizard has always collected and the fixture silently
    -- dropped — addPathway's mapped object simply had no `description` key.
    -- NOT NULL DEFAULT '' for the same reason pathways.description is: zod
    -- defaults it to "", so the column never needs to tell absent from empty.
    description VARCHAR(100) NOT NULL DEFAULT '',

    published BOOLEAN NOT NULL DEFAULT FALSE,
    -- The actual publication instant, which is NOT the schedule below. This is
    -- what renders "12 hours ago" on week 1 — a string the wizard's
    -- timingLabel() cannot emit, because it has no relative-past branch.
    published_at TIMESTAMPTZ,

    -- The schedule, kept as the wizard collects it rather than collapsed into
    -- one TIMESTAMPTZ. A wall-clock date + time + a named zone is not an
    -- instant: collapsing would lose the zone name, so an edit screen could
    -- never repopulate the picker, and it would freeze an offset against a
    -- future date whose DST rule may still change.
    -- (publish_date + publish_time) AT TIME ZONE timezone recovers the instant
    -- when a scheduler needs it, correct at evaluation time rather than write
    -- time.
    scheduled BOOLEAN NOT NULL DEFAULT FALSE,
    publish_by TEXT NOT NULL DEFAULT 'date',
    publish_date DATE,
    publish_time TIME,
    timezone VARCHAR(64) NOT NULL DEFAULT '',          -- IANA id
    timezone_label VARCHAR(120) NOT NULL DEFAULT '',   -- "(GMT+01:00) Africa/Lagos"
    -- INTEGER, not the wizard's numeric string. The input is min 0 max 365 and
    -- the CHECK is the schema owning that invariant.
    days_after_enrolment INTEGER,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_weeks_position_valid CHECK (position >= 0),
    CONSTRAINT pathway_weeks_publish_by_valid CHECK (publish_by IN ('date', 'days')),
    CONSTRAINT pathway_weeks_days_valid
        CHECK (days_after_enrolment IS NULL OR days_after_enrolment BETWEEN 0 AND 365),
    -- An unpublished week cannot carry a publication instant.
    CONSTRAINT pathway_weeks_published_at_valid
        CHECK (published_at IS NULL OR published)
);

CREATE INDEX idx_pathway_weeks_pathway ON pathway_weeks(pathway_slug, position);

CREATE TABLE pathway_lectures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    week_id UUID NOT NULL REFERENCES pathway_weeks(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,

    -- weekSchema items[]: title max 120, description max 200.
    title VARCHAR(120) NOT NULL,
    description VARCHAR(200) NOT NULL DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT pathway_lectures_position_valid CHECK (position >= 0)
);

-- No denormalised pathway_slug. It would save exactly one join on the
-- /content/<itemId> guard and cost a column that can drift from its parent
-- with nothing enforcing it.
CREATE INDEX idx_pathway_lectures_week ON pathway_lectures(week_id, position);

CREATE TABLE lecture_blocks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lecture_id UUID NOT NULL REFERENCES pathway_lectures(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,

    kind TEXT NOT NULL,
    text TEXT,
    url TEXT,
    alt TEXT,
    name TEXT,
    language TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT lecture_blocks_position_valid CHECK (position >= 0),
    CONSTRAINT lecture_blocks_kind_valid CHECK (
        kind IN ('heading', 'paragraph', 'image', 'video', 'document', 'link', 'code')),
    CONSTRAINT lecture_blocks_language_valid CHECK (
        language IS NULL
        OR language IN ('Python', 'Javascript', 'Solidity', 'Rust', 'Plain Text')),

    -- The discriminated union, enforced. Without this the table is a bag of
    -- optionals and a heading can carry a `language`, which is exactly what the
    -- Block union in lib/types/pathways.ts exists to prevent.
    --
    -- Columns rather than jsonb: jsonb would need sqlx's `json` feature, which
    -- is a dependency decision this change should not make on its own, and it
    -- would move the seven-variant invariant out of the database into Rust —
    -- the opposite of what both earlier migrations argue in their own comments.
    --
    -- IS NOT NULL rather than non-empty: emptyBlock() mints {text: ""} and
    -- {url: "", alt: ""}, so a blank block is legal.
    CONSTRAINT lecture_blocks_shape_valid CHECK (
        CASE kind
            WHEN 'heading' THEN
                text IS NOT NULL AND url IS NULL AND alt IS NULL
                AND name IS NULL AND language IS NULL
            WHEN 'paragraph' THEN
                text IS NOT NULL AND url IS NULL AND alt IS NULL
                AND name IS NULL AND language IS NULL
            WHEN 'image' THEN
                url IS NOT NULL AND alt IS NOT NULL AND text IS NULL
                AND name IS NULL AND language IS NULL
            WHEN 'video' THEN
                url IS NOT NULL AND text IS NULL AND alt IS NULL
                AND name IS NULL AND language IS NULL
            WHEN 'document' THEN
                url IS NOT NULL AND name IS NOT NULL AND text IS NULL
                AND alt IS NULL AND language IS NULL
            WHEN 'link' THEN
                url IS NOT NULL AND text IS NULL AND alt IS NULL
                AND name IS NULL AND language IS NULL
            WHEN 'code' THEN
                text IS NOT NULL AND language IS NOT NULL AND url IS NULL
                AND alt IS NULL AND name IS NULL
        END
    )
);

CREATE INDEX idx_lecture_blocks_lecture ON lecture_blocks(lecture_id, position);

-- Who is on a pathway.
--
-- The person's own facts (name, email, country, handles) stay on `users`;
-- everything here is a property of the ENROLMENT rather than the human.
CREATE TABLE enrolments (
    -- A surrogate UUID rather than the composite (user_id, pathway_slug),
    -- because this id is what the roster's row checkboxes and its bulk delete
    -- carry over the wire as LearnerRow.id. A composite would have to be
    -- serialised into one string and parsed back. The UNIQUE below gives the
    -- integrity a composite PK would have given.
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,

    -- Here rather than on the user: users.engagement_mode is one value per
    -- person, but a person can be on several pathways and the detail page
    -- switches mode per pathway.
    mode VARCHAR(128) NOT NULL,

    status TEXT NOT NULL DEFAULT 'on-track',
    progress INTEGER NOT NULL DEFAULT 0,

    -- Free text, deliberately not an FK. lib/mock/groups.ts joins groups to
    -- learners by this name within a cohort, but there is no groups table, and
    -- users.pathway is the precedent for an unconstrained reference whose
    -- target does not exist yet.
    homegroup VARCHAR(120) NOT NULL DEFAULT '',

    enrolled_on TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Without `mode`: including it would let one person hold two enrolments on
    -- one pathway and double-count in the "N users" badge.
    CONSTRAINT enrolments_user_pathway_unique UNIQUE (user_id, pathway_slug),
    CONSTRAINT enrolments_mode_valid CHECK (mode IN ('live-cohort', 'self-paced')),
    CONSTRAINT enrolments_status_valid CHECK (
        status IN ('on-track', 'completed', 'behind', 'at-risk', 'suspended')),
    CONSTRAINT enrolments_progress_valid CHECK (progress BETWEEN 0 AND 100)
);

CREATE INDEX idx_enrolments_pathway ON enrolments(pathway_slug, enrolled_on DESC, id);

-- Recorded here rather than by editing the initial schema, which is applied
-- everywhere and whose checksum must not move.
COMMENT ON COLUMN users.pathway IS
    'SUPERSEDED by enrolments.pathway_slug. Single-valued, so it cannot express '
    'a learner on two pathways. Kept only until the backfill-and-drop migration; '
    'no new writer should use it. See tasks/todo.md.';
COMMENT ON COLUMN users.engagement_mode IS
    'SUPERSEDED by enrolments.mode. See users.pathway.';
