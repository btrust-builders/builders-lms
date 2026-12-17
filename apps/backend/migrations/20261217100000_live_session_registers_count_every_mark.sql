-- Whether a register was taken is history; who is in the cohort now is not.
--
-- `marks` counted only learners still in the session's cohort, and every read
-- uses `marks > 0` to mean "a register was taken". So when every learner marked
-- for a session later left the cohort, the session read as never logged: the
-- cohort tile fell back to an older week, and the chart and the register's
-- "n of m" dropped it.
--
-- `marks` now counts every mark the session holds. `expected` and `present`
-- stay on the current roster, so percentages are still of today's learners.
-- (A learner removed from their pathway takes their marks with them —
-- `ON DELETE CASCADE` from enrolments — so nothing can count those.)
--
-- A new migration rather than an edit: 20261217090000 is applied.
CREATE OR REPLACE VIEW live_session_registers AS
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
              (count(*) FILTER (WHERE a.status = 'present'
                                  AND e.id IS NOT NULL))::INTEGER AS present
         FROM live_session_attendance a
         LEFT JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = s.cohort_id
        WHERE a.session_id = s.id) m;
