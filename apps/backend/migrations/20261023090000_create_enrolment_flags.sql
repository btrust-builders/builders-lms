-- Flags: a faculty member marking one learner's enrolment at-risk, with a note.
--
-- The faculty Student profile's "Flag At-Risk Status" panel (Figma
-- 13728:181687). Flagging sets `enrolments.status` to 'at-risk' — the column
-- every admin roster already reads — and records who flagged, when and why
-- here, so the reason is not lost in a bare status change. Append-only: a
-- second flag is a second row, newest first on the profile.
--
-- Per ENROLMENT, not per user: a learner is at risk on a pathway, and the
-- faculty member who flags them teaches that one cohort.

CREATE TABLE enrolment_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Removing a learner from a pathway removes what was said about them on it.
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,
    -- The note outlives a deleted author's account, unsigned.
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    -- Optional, as the comp's "Add optional notes for admin" says; the width
    -- mirrors FLAG_NOTE_MAX_LENGTH and the form's limit.
    note VARCHAR(1000) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The profile reads one enrolment's flags, newest first.
CREATE INDEX idx_enrolment_flags_enrolment ON enrolment_flags (enrolment_id, created_at DESC);
