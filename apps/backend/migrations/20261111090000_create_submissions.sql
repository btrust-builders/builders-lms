-- Assignments, their rubrics, and learners' submissions with their review.
--
-- The faculty Submissions section (Figma 13728:148191, the queue, and
-- 13728:165786, Review Submission). Learners cannot submit yet, so every row
-- here comes from the seeder until the student app lands; faculty write only
-- the review — scores, status, reviewer — and the feedback message.

-- One piece of work set in one week of a pathway's curriculum.
--
-- No `pathway_slug`: the week already names the pathway, and a second copy
-- could drift from it with nothing enforcing it (the same call
-- `pathway_lectures` makes).
CREATE TABLE assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    -- Removing a week removes the work set in it.
    week_id UUID NOT NULL REFERENCES pathway_weeks(id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    prompt TEXT NOT NULL DEFAULT '',
    submission_type TEXT NOT NULL,
    -- The due date is the cohort's `start_date` plus this, so one assignment
    -- serves every cohort of the pathway. Not derived from the week's
    -- position: positions move on every reorder.
    due_offset_days SMALLINT NOT NULL,
    max_attempts SMALLINT NOT NULL DEFAULT 2,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Mirrors SUBMISSION_TYPES in models/submission.rs.
    CONSTRAINT assignments_type_valid
        CHECK (submission_type IN ('written', 'github', 'link')),
    CONSTRAINT assignments_title_present CHECK (title <> ''),
    CONSTRAINT assignments_due_offset_valid CHECK (due_offset_days BETWEEN 0 AND 365),
    CONSTRAINT assignments_max_attempts_valid CHECK (max_attempts >= 1)
);

CREATE INDEX idx_assignments_week ON assignments(week_id);

-- An assignment's rubric. Each criterion is scored 1–5; that maximum is the
-- constant MAX_CRITERION_SCORE, not a column.
CREATE TABLE assignment_criteria (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    label VARCHAR(80) NOT NULL,

    CONSTRAINT assignment_criteria_position_unique UNIQUE (assignment_id, position),
    CONSTRAINT assignment_criteria_position_valid CHECK (position >= 0),
    CONSTRAINT assignment_criteria_label_present CHECK (label <> '')
);

-- One attempt by one learner (an ENROLMENT, so the work is on a pathway) at
-- one assignment. A resubmission is a new row with the next `attempt`; the
-- earlier one keeps its `resubmit` status and its review.
CREATE TABLE submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    -- Removing a learner from a pathway removes their work on it.
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,
    attempt SMALLINT NOT NULL DEFAULT 1,
    body TEXT NOT NULL DEFAULT '',
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status TEXT NOT NULL DEFAULT 'pending',
    -- The review outlives a deleted reviewer's account, unsigned.
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,

    CONSTRAINT submissions_attempt_unique UNIQUE (assignment_id, enrolment_id, attempt),
    CONSTRAINT submissions_attempt_valid CHECK (attempt >= 1),
    -- Mirrors SUBMISSION_STATUSES in models/submission.rs.
    CONSTRAINT submissions_status_valid
        CHECK (status IN ('pending', 'reviewed', 'resubmit', 'locked')),
    -- Every review decision moves `status` and `reviewed_at` together, as
    -- `enrolments_completed_at_valid` does for a completion: a review with no
    -- instant, or an instant on a pending row, is unrepresentable.
    CONSTRAINT submissions_reviewed_at_valid
        CHECK ((status <> 'pending') = (reviewed_at IS NOT NULL)),
    CONSTRAINT submissions_reviewed_after_submitted
        CHECK (reviewed_at IS NULL OR reviewed_at >= submitted_at)
);

-- A learner's submissions — the roster's "View submissions" — and their
-- latest attempt at each assignment, Recent Scores' `DISTINCT ON`. No index
-- on `status`: the queue orders by expressions (`status <> 'pending'`, a
-- CASE) no plain btree serves, and reaches its rows through the cohort's
-- enrolments, not by status.
CREATE INDEX idx_submissions_enrolment_attempt
    ON submissions(enrolment_id, assignment_id, attempt DESC);
-- `ON DELETE SET NULL` from users.
CREATE INDEX idx_submissions_reviewed_by ON submissions(reviewed_by);

-- The links a submission carries (a repository, a document). Links only:
-- there are no file attachments.
CREATE TABLE submission_links (
    submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    label VARCHAR(120) NOT NULL DEFAULT '',
    url TEXT NOT NULL,

    PRIMARY KEY (submission_id, position),
    CONSTRAINT submission_links_position_valid CHECK (position >= 0),
    CONSTRAINT submission_links_url_present CHECK (url <> '')
);

-- A score per criterion. That the criterion belongs to the submission's
-- assignment is checked by the review handler, which reads the rubric under
-- the same lock.
CREATE TABLE submission_scores (
    submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    criterion_id UUID NOT NULL REFERENCES assignment_criteria(id) ON DELETE CASCADE,
    score SMALLINT NOT NULL,

    PRIMARY KEY (submission_id, criterion_id),
    -- 1..MAX_CRITERION_SCORE.
    CONSTRAINT submission_scores_score_valid CHECK (score BETWEEN 1 AND 5)
);

-- `ON DELETE CASCADE` from a removed criterion.
CREATE INDEX idx_submission_scores_criterion ON submission_scores(criterion_id);

-- The feedback thread under a submission. Append-only, like
-- `enrolment_flags`: faculty add a message with each review that carries
-- feedback; learner messages are seeded until the student app can write them.
CREATE TABLE submission_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    -- The message outlives a deleted author's account, unsigned.
    author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    author_role TEXT NOT NULL,
    -- The width mirrors FEEDBACK_MAX_LENGTH.
    body VARCHAR(4000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT submission_messages_role_valid CHECK (author_role IN ('faculty', 'learner')),
    CONSTRAINT submission_messages_body_present CHECK (body <> '')
);

-- The review page reads one submission's thread, oldest first.
CREATE INDEX idx_submission_messages_submission
    ON submission_messages(submission_id, created_at);
-- `ON DELETE SET NULL` from users.
CREATE INDEX idx_submission_messages_author ON submission_messages(author_id);

-- Each week's 1-based ordinal in its pathway's curriculum — the number the
-- frontend's `weekLabel` turns into "W.03". Ordered exactly as the curriculum
-- reads (position, created_at, id), and computed, never stored: positions have
-- gaps and move on every reorder. One definition, so the queue, the review
-- page and the snapshot cannot number a week differently.
CREATE VIEW pathway_week_numbers AS
SELECT id,
       pathway_slug,
       row_number() OVER (PARTITION BY pathway_slug
                              ORDER BY position, created_at, id)::INTEGER AS number
  FROM pathway_weeks;
