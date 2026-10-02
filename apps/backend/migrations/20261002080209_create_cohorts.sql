-- Cohorts: dated intakes of a pathway's live cohort.
--
-- They were process memory (apps/frontend/lib/mock/cohorts.ts), and their
-- rosters were invented — rows generated from a stored `enrolled` number,
-- with no connection to `enrolments` at all. Here a cohort is a dated window
-- on one pathway, and its roster is the live-cohort enrolments that point at
-- it. `enrolled` is a count, never a column.
--
-- Status (upcoming / live / completed) is not stored either: it is a pure
-- function of the two dates and today, computed in SQL by the cohort
-- handlers. A stored status would need a writer nothing provides.

CREATE TABLE cohorts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Server-minted from the title, like a pathway's. `history` is reserved
    -- (it is the cohorts history route); that rule lives in Rust, beside the
    -- routes it protects, not in a CHECK.
    slug VARCHAR(60) NOT NULL UNIQUE,
    title VARCHAR(80) NOT NULL,

    pathway_slug VARCHAR(60) NOT NULL
        REFERENCES pathways(slug) ON DELETE CASCADE ON UPDATE CASCADE,

    -- Calendar dates, not instants: a cohort runs "Aug 3 – Nov 6", and that
    -- is the same days wherever the reader is.
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,

    capacity INTEGER NOT NULL,
    published BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT cohorts_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    CONSTRAINT cohorts_title_present CHECK (title <> ''),
    CONSTRAINT cohorts_dates_ordered CHECK (end_date >= start_date),
    CONSTRAINT cohorts_capacity_valid CHECK (capacity BETWEEN 1 AND 500),

    -- The target of enrolments' composite foreign key below. Redundant as a
    -- uniqueness rule (id alone is unique); it exists so the database, not a
    -- handler, can refuse a learner whose cohort belongs to another pathway.
    CONSTRAINT cohorts_id_pathway_unique UNIQUE (id, pathway_slug)
);

CREATE INDEX idx_cohorts_pathway ON cohorts(pathway_slug);

-- Faculty assigned to a cohort: the `pathway_faculty` shape, per cohort. The
-- person is a `users` row with the instructor role; the job title the card
-- prints ("Bitcoin Developer") is assignment data and lives here.
CREATE TABLE cohort_faculty (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(120) NOT NULL DEFAULT 'Faculty',
    status VARCHAR(16) NOT NULL DEFAULT 'Active',
    added_on DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Assigned twice to one cohort would be counted twice on the card.
    CONSTRAINT cohort_faculty_unique UNIQUE (cohort_id, user_id),
    CONSTRAINT cohort_faculty_status_valid CHECK (status IN ('Active', 'Inactive'))
);

-- A learner's cohort. NULL is "on the pathway, in no cohort" — every
-- self-paced learner, and a live-cohort learner not yet placed.
ALTER TABLE enrolments ADD COLUMN cohort_id UUID;

-- Composite, so a Mastering Bitcoin enrolment cannot point at a Rust cohort:
-- the pair must exist in cohorts. SET NULL on delete, so deleting a cohort
-- returns its learners to their pathway rather than unenrolling them. One
-- cohort per person per pathway follows from enrolments' existing
-- UNIQUE (user_id, pathway_slug).
ALTER TABLE enrolments
    ADD CONSTRAINT enrolments_cohort_fkey
        FOREIGN KEY (cohort_id, pathway_slug)
        REFERENCES cohorts (id, pathway_slug)
        ON DELETE SET NULL (cohort_id),
    ADD CONSTRAINT enrolments_cohort_live_only
        CHECK (cohort_id IS NULL OR mode = 'live-cohort');

CREATE INDEX idx_enrolments_cohort ON enrolments(cohort_id, enrolled_on DESC, id)
    WHERE cohort_id IS NOT NULL;
