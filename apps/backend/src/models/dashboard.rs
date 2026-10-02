use serde::Serialize;

/// The Total Learners tile's chip: learners whose first enrolment falls in
/// this many days.
pub const NEW_LEARNER_DAYS: i32 = 30;

/// Enrolments on one pathway, for the Students Distribution card.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PathwayLearnersResponse {
    pub slug: String,
    pub title: String,
    pub learners: i32,
}

/// The admin dashboard's figures, every one counted from `enrolments` with the
/// pathway and cohort screens' definitions. Counts, not percentages: the
/// shares are derived where they are drawn, so a count and its share cannot
/// disagree.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DashboardResponse {
    /// People with at least one enrolment — the tile says Learners.
    pub total_learners: i32,
    /// Learners whose FIRST enrolment is within `NEW_LEARNER_DAYS`.
    pub new_learners: i32,
    pub total_enrolments: i32,
    pub completed_enrolments: i32,
    /// Enrolments at risk or behind — `DROPOUT_RISK_STATUSES`.
    pub dropout_risk: i32,
    /// Median days from enrolment to completion; `null` until anyone has
    /// completed, which is not the same as 0 days.
    pub median_completion_days: Option<i32>,
    /// Completions since the start of this calendar quarter.
    pub graduated_this_quarter: i32,
    pub pathways_created_this_year: i32,
    /// Pathways with any enrolment, most learners first.
    pub pathway_distribution: Vec<PathwayLearnersResponse>,
}
