-- A cohort's live sessions, what each one carries, and who attended.
--
-- The faculty Live Sessions section (Figma 13728:165017, the index, and
-- 13728:166643, Live Session Details). Nothing here is written by a screen yet
-- except attendance: sessions, their agenda, checklists, resources, breakouts
-- and RSVPs come from the seeder until the Schedule Live Session wizard (and,
-- for RSVPs, the student app) lands.
--
-- Not `pathway_sessions`: that is the pathway's template, one row per topic
-- for every cohort that runs it. These are the meetings one cohort actually
-- holds, with a link, a host and a register. Not `events` either: an event has
-- no zone (its migration calls that a known gap) and no cohort.

-- One meeting of one cohort.
--
-- The time is the same shape as `pathway_sessions`' — a wall-clock date and
-- times plus the IANA zone they are in — for the same reason: collapsing it to
-- an instant freezes an offset against a future DST rule. The instant is
-- derived once, by `live_session_times`.
CREATE TABLE live_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    -- Removing a cohort removes the sessions it held.
    cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    held_on DATE NOT NULL,
    starts_at TIME NOT NULL,
    ends_at TIME NOT NULL,
    timezone VARCHAR(64) NOT NULL,
    -- "Location or call link", one field as the wizard draws it — the same
    -- call `events.location` makes. The page links it only when it is http(s).
    location VARCHAR(200) NOT NULL DEFAULT '',
    -- NULL is no limit.
    capacity INTEGER,
    description VARCHAR(2000) NOT NULL DEFAULT '',
    -- "Created by" outlives a deleted account, unsigned.
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    -- Links only: there is no file storage. A recording is published to
    -- learners or not; the link alone is staff-only.
    recording_url TEXT,
    recording_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT live_sessions_title_present CHECK (title <> ''),
    -- An end before a start is a typo the renderer would print verbatim.
    CONSTRAINT live_sessions_times_ordered CHECK (ends_at > starts_at),
    -- An unknown zone raises here ("time zone not recognized"), so every
    -- stored row converts. `timezone(text, timestamp)` is immutable.
    CONSTRAINT live_sessions_timezone_valid
        CHECK ((TIMESTAMP '2000-01-01' AT TIME ZONE timezone) IS NOT NULL),
    CONSTRAINT live_sessions_capacity_valid CHECK (capacity IS NULL OR capacity BETWEEN 1 AND 500),
    CONSTRAINT live_sessions_recording_url_present
        CHECK (recording_url IS NULL OR recording_url <> ''),
    -- Nothing to publish without a link.
    CONSTRAINT live_sessions_recording_published_needs_url
        CHECK (NOT recording_published OR recording_url IS NOT NULL)
);

-- A cohort's sessions in date order — every read starts here.
CREATE INDEX idx_live_sessions_cohort ON live_sessions(cohort_id, held_on, starts_at, id);
-- `ON DELETE SET NULL` from users.
CREATE INDEX idx_live_sessions_created_by ON live_sessions(created_by);

-- Each session's instants, its week of the cohort and where it stands now.
-- Computed, never stored, so they cannot disagree with the row: one
-- definition for the index, the details page and the cohort tab.
--
-- `week` is 1-based from the cohort's `start_date`, the frontend's
-- `currentWeek` (lib/cohort-display.ts). `status` is against NOW(), as a
-- cohort's status is: `upcoming` before the start, `live` until the end, then
-- `ended`.
CREATE VIEW live_session_times AS
SELECT s.id,
       s.cohort_id,
       (s.held_on + s.starts_at) AT TIME ZONE s.timezone AS start_instant,
       (s.held_on + s.ends_at) AT TIME ZONE s.timezone AS end_instant,
       ((s.held_on - c.start_date) / 7 + 1)::INTEGER AS week,
       CASE
           WHEN NOW() < (s.held_on + s.starts_at) AT TIME ZONE s.timezone THEN 'upcoming'
           WHEN NOW() < (s.held_on + s.ends_at) AT TIME ZONE s.timezone THEN 'live'
           ELSE 'ended'
       END AS status
  FROM live_sessions s
  JOIN cohorts c ON c.id = s.cohort_id;

-- The agenda, in order. Each line's offset ("+0:10") and the total ("90
-- mins") are sums of `minutes`, never stored.
CREATE TABLE live_session_agenda_items (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    title VARCHAR(120) NOT NULL,
    minutes SMALLINT NOT NULL,

    PRIMARY KEY (session_id, position),
    CONSTRAINT live_session_agenda_items_position_valid CHECK (position >= 0),
    CONSTRAINT live_session_agenda_items_title_present CHECK (title <> ''),
    CONSTRAINT live_session_agenda_items_minutes_valid CHECK (minutes BETWEEN 1 AND 480)
);

-- "Before the next session" and "After the session". Ticking one is a later
-- write; `done_at` and `done_by` move together, as a review's do.
CREATE TABLE live_session_checklist_items (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    phase TEXT NOT NULL,
    position INTEGER NOT NULL,
    label VARCHAR(120) NOT NULL,
    done_at TIMESTAMPTZ,
    done_by UUID REFERENCES users(id) ON DELETE SET NULL,

    PRIMARY KEY (session_id, phase, position),
    -- Mirrors CHECKLIST_PHASES in models/live_session.rs.
    CONSTRAINT live_session_checklist_items_phase_valid CHECK (phase IN ('before', 'after')),
    CONSTRAINT live_session_checklist_items_position_valid CHECK (position >= 0),
    CONSTRAINT live_session_checklist_items_label_present CHECK (label <> ''),
    -- A tick outlives its author's account, so `done_by` may be NULL on a
    -- done item — but never set on an undone one.
    CONSTRAINT live_session_checklist_items_done_valid
        CHECK (done_by IS NULL OR done_at IS NOT NULL)
);

-- `ON DELETE SET NULL` from users.
CREATE INDEX idx_live_session_checklist_items_done_by ON live_session_checklist_items(done_by);

-- Resources: links only, as a submission's are.
CREATE TABLE live_session_resources (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    title VARCHAR(120) NOT NULL,
    url TEXT NOT NULL,

    PRIMARY KEY (session_id, position),
    CONSTRAINT live_session_resources_position_valid CHECK (position >= 0),
    CONSTRAINT live_session_resources_title_present CHECK (title <> ''),
    CONSTRAINT live_session_resources_url_present CHECK (url <> '')
);

-- A session's breakout groups. One built on a homegroup takes its members
-- from `enrolments.group_id`, so membership is not copied here; the wizard's
-- auto-generated groups will add a members table of their own.
CREATE TABLE live_session_breakouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    name VARCHAR(80) NOT NULL,
    -- A deleted homegroup leaves the breakout, empty, rather than removing it.
    cohort_group_id UUID REFERENCES cohort_groups(id) ON DELETE SET NULL,
    facilitator_id UUID REFERENCES users(id) ON DELETE SET NULL,

    CONSTRAINT live_session_breakouts_position_unique UNIQUE (session_id, position),
    CONSTRAINT live_session_breakouts_position_valid CHECK (position >= 0),
    CONSTRAINT live_session_breakouts_name_present CHECK (name <> '')
);

-- `ON DELETE SET NULL` from cohort_groups and users.
CREATE INDEX idx_live_session_breakouts_group ON live_session_breakouts(cohort_group_id);
CREATE INDEX idx_live_session_breakouts_facilitator ON live_session_breakouts(facilitator_id);

-- A learner's answer to the invitation. Written by the student app; seeded
-- until then.
CREATE TABLE live_session_rsvps (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,
    response TEXT NOT NULL,
    responded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (session_id, enrolment_id),
    -- Mirrors RSVP_RESPONSES in models/live_session.rs.
    CONSTRAINT live_session_rsvps_response_valid
        CHECK (response IN ('attending', 'maybe', 'declined'))
);

-- `ON DELETE CASCADE` from enrolments.
CREATE INDEX idx_live_session_rsvps_enrolment ON live_session_rsvps(enrolment_id);

-- The register. No row is "not marked yet"; a mark is present or absent.
-- Faculty write it, any time after the session has started.
CREATE TABLE live_session_attendance (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    -- Removing a learner from a pathway removes their marks on it.
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    -- The mark outlives a deleted marker's account, unsigned.
    marked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    PRIMARY KEY (session_id, enrolment_id),
    -- Mirrors ATTENDANCE_STATUSES in models/live_session.rs.
    CONSTRAINT live_session_attendance_status_valid CHECK (status IN ('present', 'absent'))
);

-- A learner's marks across sessions ("Sessions attended"), and the
-- `ON DELETE CASCADE` from enrolments.
CREATE INDEX idx_live_session_attendance_enrolment ON live_session_attendance(enrolment_id);
-- `ON DELETE SET NULL` from users.
CREATE INDEX idx_live_session_attendance_marked_by ON live_session_attendance(marked_by);
