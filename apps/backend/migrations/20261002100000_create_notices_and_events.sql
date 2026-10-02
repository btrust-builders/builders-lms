-- Notices and events: the Notices & Events screen, the dashboard's Latest
-- Notices card and the sidebar badge.
--
-- They were process memory (apps/frontend/lib/mock/notices.ts and events.ts):
-- reset on every restart, capped at 20 and 40 rows so the arrays could not
-- grow for the life of the process, and "upcoming" was decided by the
-- frontend's clock.
--
-- Hand-named rather than `sqlx migrate add`: a generated timestamp is the
-- current time, which today sorts before 20261002090000.

-- ---------------------------------------------------------------------------
-- Audience.
--
-- Stored as the labels the picker draws (Figma 12489:92444), not resolved to
-- people: nothing outside the admin screens reads a notice or an event yet,
-- so there is no one to resolve them for. Six fixed labels that mix a role
-- ("Faculty") with an enrolment mode ("Learner - Live cohort") — a mapping
-- onto users.roles and enrolments.mode is implied, and is the job of whatever
-- first shows a learner their notices.
--
-- The rule is the frontend's `audienceSchema` with the database as the
-- enforcer: at least one label, every label known, and "All users" alone —
-- it already includes everyone. Written once, as an IMMUTABLE function both
-- tables' CHECKs call, so adding a label is one function replaced rather than
-- two constraints changed in lockstep. The Rust copy is
-- `models::audience::AUDIENCE_LABELS`.

CREATE FUNCTION audience_valid(audience TEXT[]) RETURNS BOOLEAN
    LANGUAGE sql IMMUTABLE
    AS $$
        SELECT cardinality(audience) > 0
           AND audience <@ ARRAY['All users', 'Learner - Live cohort', 'Learner - Self-paced',
                                 'Faculty', 'Mentor', 'Moderator']::TEXT[]
           AND (NOT 'All users' = ANY(audience) OR cardinality(audience) = 1)
    $$;

CREATE TABLE notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- The design's "Type"; `kind` because the badge it drives is a kind of
    -- notice, and `type` is a keyword in half the languages that read this.
    kind VARCHAR(16) NOT NULL,
    title VARCHAR(120) NOT NULL,
    body VARCHAR(2000) NOT NULL,
    audience TEXT[] NOT NULL,

    -- Who posted it. Nothing renders it yet; recorded because it cannot be
    -- recovered later. SET NULL so deleting an admin keeps their notices.
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT notices_kind_valid CHECK (kind IN ('Announcement', 'Deadline', 'Resources')),
    CONSTRAINT notices_title_present CHECK (title <> ''),
    CONSTRAINT notices_body_present CHECK (body <> ''),
    CONSTRAINT notices_audience_valid CHECK (audience_valid(audience))
);

-- Both cards and the badge read newest first.
CREATE INDEX idx_notices_created ON notices(created_at DESC, id);

-- ---------------------------------------------------------------------------
-- Events.
--
-- A calendar day plus wall-clock start and end, the `pathway_sessions` shape.
-- There is NO time zone: the Schedule Event dialog collects none, and every
-- screen formats these as UTC. That is a known gap — an event with a call link
-- needs an instant — recorded in docs/routes.md rather than papered over with
-- a column nothing writes. `(held_on + starts_at) AT TIME ZONE tz` recovers
-- the instant once a zone exists.
--
-- One day per event: the dialog has one date, and `ends_at > starts_at` means
-- an event cannot cross midnight.

CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    title VARCHAR(120) NOT NULL,
    type VARCHAR(32) NOT NULL,

    held_on DATE NOT NULL,
    starts_at TIME NOT NULL,
    ends_at TIME NOT NULL,

    -- "Location or call link" — one field in the comp, so one column. The
    -- platform pill is guessed from it on the frontend, never stored.
    location VARCHAR(200) NOT NULL DEFAULT '',
    -- NULL when the box was left blank: no cap, not a cap of zero.
    capacity INTEGER,
    audience TEXT[] NOT NULL,
    description VARCHAR(1000) NOT NULL DEFAULT '',

    -- The dialog collects no host, so the admin who scheduled it hosts it. A
    -- foreign key rather than the name, so a renamed user's events follow
    -- them; SET NULL so deleting the account keeps the event, hostless.
    host_id UUID REFERENCES users(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT events_title_present CHECK (title <> ''),
    CONSTRAINT events_type_valid CHECK (
        type IN ('Guest lecture', 'Cohort session', 'Office hours', 'Demo day', 'Workshop', 'Other')
    ),
    CONSTRAINT events_times_ordered CHECK (ends_at > starts_at),
    CONSTRAINT events_capacity_valid CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 10000),
    CONSTRAINT events_audience_valid CHECK (audience_valid(audience))
);

-- The calendar reads a month, the Upcoming card reads from today, both in
-- this order.
CREATE INDEX idx_events_when ON events(held_on, starts_at, title);
