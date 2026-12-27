-- Who a live session is for, and who is in each of its breakout groups — what
-- the Schedule Live Session wizard writes.
--
-- A session belongs to one cohort. It is for the whole cohort (`open_to_all`,
-- every seeded session) or for the learners ticked in the wizard
-- (`live_session_participants`). `live_session_audience` is that list, counted
-- only while each learner is still in the cohort, as the register always was.

ALTER TABLE live_sessions ADD COLUMN open_to_all BOOLEAN NOT NULL DEFAULT TRUE;

-- The wizard run that published the session: a key the browser mints per
-- draft, so a publish retried after a lost response finds the session it
-- already made instead of making a second. NULL for seeded sessions.
ALTER TABLE live_sessions ADD COLUMN submission_key UUID UNIQUE;

-- The learners a session is for when it is not open to all. Ignored when it is.
CREATE TABLE live_session_participants (
    session_id UUID NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,

    PRIMARY KEY (session_id, enrolment_id)
);

-- `ON DELETE CASCADE` from enrolments.
CREATE INDEX idx_live_session_participants_enrolment ON live_session_participants(enrolment_id);

-- A breakout group's members — THE membership, for every breakout: the wizard
-- writes the ones it dealt (auto-generated, or a homegroup's, shuffled or
-- not), and the seed writes its homegroups'. `cohort_group_id` is only where a
-- group came from. So a session keeps the groups it was given even when
-- homegroups are reshuffled later, and an empty group is just empty.
CREATE TABLE live_session_breakout_members (
    breakout_id UUID NOT NULL REFERENCES live_session_breakouts(id) ON DELETE CASCADE,
    enrolment_id UUID NOT NULL REFERENCES enrolments(id) ON DELETE CASCADE,

    PRIMARY KEY (breakout_id, enrolment_id)
);

-- `ON DELETE CASCADE` from enrolments.
CREATE INDEX idx_live_session_breakout_members_enrolment
    ON live_session_breakout_members(enrolment_id);

-- The breakouts already seeded were read through their homegroup; give them
-- the members they showed.
INSERT INTO live_session_breakout_members (breakout_id, enrolment_id)
SELECT b.id, e.id
  FROM live_session_breakouts b
  JOIN live_sessions s ON s.id = b.session_id
  JOIN enrolments e ON e.group_id = b.cohort_group_id AND e.cohort_id = s.cohort_id;

-- Each session's learners: its cohort's, all of them or the ticked ones, while
-- they are still in the cohort. THE audience — the register's rows and the
-- attendance write read it.
CREATE VIEW live_session_audience AS
SELECT s.id AS session_id, e.id AS enrolment_id
  FROM live_sessions s
  JOIN enrolments e ON e.cohort_id = s.cohort_id
 WHERE s.open_to_all
    OR EXISTS (SELECT 1 FROM live_session_participants p
                WHERE p.session_id = s.id AND p.enrolment_id = e.id);

-- `expected` and `present` over the audience, no longer the whole cohort;
-- `marks` is still every mark the session holds (20261217100000).
--
-- The audience rule is written against the outer session here rather than
-- read through `live_session_audience`: every session list computes this view
-- per row, and joining the audience view back to `live_sessions` for each
-- session and each mark cost twice the reads (measured on the seed).
CREATE OR REPLACE VIEW live_session_registers AS
SELECT s.id AS session_id,
       r.expected,
       m.marks,
       m.present
  FROM live_sessions s
 CROSS JOIN LATERAL (
       SELECT count(*)::INTEGER AS expected
         FROM enrolments e
        WHERE e.cohort_id = s.cohort_id
          AND (s.open_to_all
               OR EXISTS (SELECT 1 FROM live_session_participants p
                           WHERE p.session_id = s.id AND p.enrolment_id = e.id))) r
 CROSS JOIN LATERAL (
       SELECT count(*)::INTEGER AS marks,
              (count(*) FILTER (
                   WHERE a.status = 'present'
                     AND e.id IS NOT NULL
                     AND (s.open_to_all
                          OR EXISTS (SELECT 1 FROM live_session_participants p
                                      WHERE p.session_id = s.id
                                        AND p.enrolment_id = e.id))))::INTEGER AS present
         FROM live_session_attendance a
         LEFT JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = s.cohort_id
        WHERE a.session_id = s.id) m;
