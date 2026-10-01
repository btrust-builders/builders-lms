-- When an enrolment completed.
--
-- The one fact missing behind the pathway detail page's last four invented
-- figures. Three of them cannot be computed without it:
--
--   Dropout Risk             status IN ('at-risk','behind')   — already possible
--   Completion Rate          status = 'completed' / all        — already possible
--   Total Learners Graduated completed THIS QUARTER            — needs an instant
--   Avg Completion Time      median(completed - enrolled)      — needs an instant
--
-- `updated_at` is not that instant. It is bumped by any write — a progress
-- tick, a homegroup rename — so `updated_at - enrolled_on` is an upper bound
-- that silently grows, and a row completed last quarter and touched today
-- would count as this quarter's graduate.
--
-- The CHECK is the point. A completion with no instant, or an instant with no
-- completion, is exactly the half-state that made `updated_at` useless, and a
-- nullable column with no constraint invites it back the first time a handler
-- sets `status` alone. Writers must move both together — the same rule
-- `pathway_weeks_published_at_valid` already imposes on published/published_at.
ALTER TABLE enrolments ADD COLUMN completed_at TIMESTAMPTZ;

-- Backfill before the constraint, or every existing completed row violates it.
-- `updated_at` is the best available approximation for rows that predate the
-- column, and it is only ever used here, once: from now on the writer sets a
-- real instant.
UPDATE enrolments
   SET completed_at = updated_at
 WHERE status = 'completed' AND completed_at IS NULL;

ALTER TABLE enrolments
    ADD CONSTRAINT enrolments_completed_at_valid
        CHECK ((status = 'completed') = (completed_at IS NOT NULL));

-- No index on completed_at. Its one reader is the grouped stats query in
-- get_pathway, which also counts dropouts over EVERY enrolment of the pathway,
-- so the planner always scans idx_enrolments_pathway — measured, an index here
-- took 0 scans while costing upkeep on every status write. Add one alongside a
-- query that filters on completed_at alone.
