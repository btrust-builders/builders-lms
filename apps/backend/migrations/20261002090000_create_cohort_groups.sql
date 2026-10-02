-- Groups: homegroups of a cohort's learners.
--
-- `pathway_groups` already modelled a homegroup — a named group of learners
-- with a meeting slot, its member count derived, never stored — but scoped to
-- a pathway, while the Groups screen's groups (process memory until now,
-- apps/frontend/lib/mock/groups.ts) were scoped to a cohort. Two models of
-- one thing. This EVOLVES the existing table rather than adding a second:
-- a group belongs to a cohort, and the pathway follows from the cohort.
--
-- Membership becomes a foreign key. It was a free-text name match —
-- enrolments.homegroup = pathway_groups.name — whose FK was blocked by
-- homegroup's DEFAULT '', and which would have mixed two cohorts' "Homegroup
-- A" the moment one pathway had two cohorts.

ALTER TABLE pathway_groups RENAME TO cohort_groups;
ALTER INDEX pathway_groups_pkey RENAME TO cohort_groups_pkey;

-- Emptied rather than backfilled. Only the seed ever wrote pathway_groups
-- (and enrolments.homegroup), and the seed runs after every migration — so
-- wherever this runs, `cohorts` is still empty and there is no cohort to move
-- a group into. The seed recreates the groups under their cohorts, members
-- included. An empty table also lets the new columns be NOT NULL from birth.
DELETE FROM cohort_groups;

ALTER TABLE cohort_groups
    ADD COLUMN cohort_id UUID NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
    ADD COLUMN slug VARCHAR(60) NOT NULL,
    ADD COLUMN capacity INTEGER NOT NULL,
    ADD COLUMN discord_channel VARCHAR(100),
    ADD CONSTRAINT cohort_groups_slug_unique UNIQUE (slug),
    ADD CONSTRAINT cohort_groups_slug_format CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    ADD CONSTRAINT cohort_groups_capacity_valid CHECK (capacity BETWEEN 1 AND 50),
    -- Stored without the leading '#', no whitespace: it is a channel name.
    ADD CONSTRAINT cohort_groups_discord_valid
        CHECK (discord_channel IS NULL OR discord_channel ~ '^[^\s#][^\s]*$'),
    -- The target of enrolments' composite foreign key below.
    ADD CONSTRAINT cohort_groups_id_cohort_unique UNIQUE (id, cohort_id);

-- Unique per cohort, case-insensitively: "Homegroup A" and "homegroup a" in
-- one cohort would be two groups a person cannot tell apart, and
-- auto-generate's "first unused letter" depends on names being distinct.
CREATE UNIQUE INDEX cohort_groups_cohort_name_unique ON cohort_groups (cohort_id, lower(name));

-- The pathway and the mode both follow from the cohort now.
ALTER TABLE cohort_groups
    DROP CONSTRAINT pathway_groups_name_unique,
    DROP CONSTRAINT pathway_groups_mode_valid,
    DROP COLUMN pathway_slug,
    DROP COLUMN mode;

-- Membership. Composite, so a learner's group must be in the learner's own
-- cohort. SET NULL on delete: deleting a group returns its members to the
-- cohort unassigned, which is what the Delete dialog promises. A group is
-- only meaningful inside a cohort; the handlers that clear cohort_id clear
-- group_id with it.
ALTER TABLE enrolments
    ADD COLUMN group_id UUID,
    ADD CONSTRAINT enrolments_group_fkey
        FOREIGN KEY (group_id, cohort_id)
        REFERENCES cohort_groups (id, cohort_id)
        ON DELETE SET NULL (group_id);

CREATE INDEX idx_enrolments_group ON enrolments(group_id, enrolled_on DESC, id)
    WHERE group_id IS NOT NULL;

-- The name lives on the group now; the API still reports it as `homegroup`,
-- read through the join. Nothing to carry over, for the reason above.
ALTER TABLE enrolments DROP COLUMN homegroup;
