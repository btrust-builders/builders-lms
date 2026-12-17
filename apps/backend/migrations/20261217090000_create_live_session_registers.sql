-- Each live session's register, counted once.
--
-- "A mark counts only while its learner is in the session's cohort" was
-- written out by hand in every read (`handlers/live_sessions.rs`), and one copy
-- had already dropped the cohort check. One view, beside `live_session_times`,
-- for the same reason that view exists: one definition no read can drift from.
--
-- `expected` is the cohort's learners — the session's audience; `marks` how
-- many of them are marked (0 is "no register yet"); `present` how many of
-- those marks are present (mirrors ATTENDANCE_PRESENT).
CREATE VIEW live_session_registers AS
SELECT s.id AS session_id,
       r.expected,
       m.marks,
       m.present
  FROM live_sessions s
 CROSS JOIN LATERAL (
       SELECT count(*)::INTEGER AS expected
         FROM enrolments e
        WHERE e.cohort_id = s.cohort_id) r
 CROSS JOIN LATERAL (
       SELECT count(*)::INTEGER AS marks,
              (count(*) FILTER (WHERE a.status = 'present'))::INTEGER AS present
         FROM live_session_attendance a
         JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = s.cohort_id
        WHERE a.session_id = s.id) m;
