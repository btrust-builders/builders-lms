use serde::Serialize;
use uuid::Uuid;

use crate::models::enrolment::LearnerPageResponse;

/// The progress bands the Grade Distribution card draws. Progress stands in
/// for a grade — no grades are recorded anywhere. Mirrors `GRADE_BUCKETS` in
/// `apps/frontend/lib/validation/analytics-options.ts`: outstanding is 90 and
/// up, passing 70–89, everything below needs support.
pub const PROGRESS_OUTSTANDING: i32 = 90;
pub const PROGRESS_PASSING: i32 = 70;

/// How many at-risk learners the card lists. It scrolls; the badge carries
/// the full count.
pub const AT_RISK_LIST: i64 = 20;

/// The enrolments chart's bars: the twelve months ending with this one.
pub const ENROLMENT_MONTHS: i32 = 12;

#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ProgressBucketsResponse {
    pub outstanding: i32,
    pub passing: i32,
    pub support: i32,
}

/// An enrolment flagged at risk — status `at-risk` or `behind`, the
/// `DROPOUT_RISK_STATUSES` every other dropout figure counts.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AtRiskLearnerResponse {
    /// The enrolment's id; a person on two pathways is two rows.
    pub id: Uuid,
    pub name: String,
    pub pathway_title: String,
    pub progress: i32,
}

/// Mean progress on one pathway, over the pathways anyone is enrolled on.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct PathwayProgressResponse {
    pub slug: String,
    pub title: String,
    pub percent: i32,
}

/// Enrolments started in one month, by mode. `month` is `"yyyy-mm"`.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct EnrolmentMonthResponse {
    pub month: String,
    pub live: i32,
    pub self_paced: i32,
}

/// The Overview tab, counted from `enrolments`. Counts, not percentages: the
/// shares ("% of all learners", completion rate) are derived where they are
/// drawn, so a count and its share cannot disagree.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct AnalyticsOverviewResponse {
    pub total_enrolments: i32,
    pub live_learners: i32,
    pub self_paced_learners: i32,
    /// Not suspended.
    pub active_learners: i32,
    pub completed_learners: i32,
    /// Mean progress, rounded; 0 with no enrolments.
    pub average_progress: i32,
    pub progress_buckets: ProgressBucketsResponse,
    pub at_risk_total: i32,
    /// The lowest-progress `AT_RISK_LIST` of them.
    pub at_risk: Vec<AtRiskLearnerResponse>,
    pub pathway_progress: Vec<PathwayProgressResponse>,
    /// Oldest first, `ENROLMENT_MONTHS` long, empty months as zeros.
    pub enrolments_by_month: Vec<EnrolmentMonthResponse>,
}

/// One engagement mode's tab figures.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModeAnalyticsStatsResponse {
    pub size: i32,
    /// Not suspended.
    pub active: i32,
    pub average_progress: i32,
    /// At risk or behind.
    pub at_risk: i32,
}

/// A mode's tab: its figures and one page of its learners, the shared roster.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct ModeAnalyticsResponse {
    pub stats: ModeAnalyticsStatsResponse,
    pub learners: LearnerPageResponse,
}
