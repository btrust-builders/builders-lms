use chrono::{DateTime, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// Route segments under `/admin/cohorts` a cohort slug may not take.
pub const RESERVED_COHORT_SLUGS: [&str; 1] = ["history"];

/// Mirror the CHECKs in `20261002080209_create_cohorts.sql` and
/// `apps/frontend/lib/validation/cohort-options.ts`.
pub const COHORT_TITLE_MAX_LENGTH: usize = 80;
pub const MIN_COHORT_CAPACITY: i32 = 1;
pub const MAX_COHORT_CAPACITY: i32 = 500;
pub const MAX_FACULTY_PER_COHORT: usize = 10;

/// A faculty assignment on a cohort: the person from `users`, the job title
/// and status from `cohort_faculty`. `handle` is derived from the name, as
/// the pathway faculty card does — there is no handle column on `users`.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortFacultyResponse {
    /// The assignment's id — what the faculty card's Delete removes.
    pub id: Uuid,
    pub user_id: Uuid,
    pub name: String,
    pub handle: String,
    pub role: String,
    pub status: String,
    pub added_on: NaiveDate,
}

/// One cohort, as the grid card and the detail header draw it.
///
/// `status` and `enrolled` are computed, never stored. Status is the CASE in
/// `handlers::cohorts` over today's date, and is written down there and only
/// there; `enrolled` counts the enrolments pointing at the cohort, where the
/// fixture stored the number and generated a roster to match it.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortResponse {
    pub id: Uuid,
    pub slug: String,
    pub title: String,
    pub pathway_slug: String,
    pub pathway_title: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub status: String,
    pub capacity: i32,
    pub enrolled: i32,
    pub published: bool,
    pub created_at: DateTime<Utc>,
    pub faculty: Vec<CohortFacultyResponse>,
}

/// A `cohort_faculty` assignment that grants access. `Inactive` keeps the row
/// (the card still lists who taught) but the faculty member can no longer read
/// the cohort — `cohort_faculty_status_valid` is the other half of this pair.
pub const COHORT_FACULTY_ACTIVE: &str = "Active";

/// The grid, plus the figures every cohort-count reader shows: the cohorts
/// badge, the dashboard's Active Cohorts tile, the users page's Live Cohorts
/// card, Quick Links.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortListResponse {
    pub cohorts: Vec<CohortResponse>,
    /// Distinct pathways with at least one cohort.
    pub pathways: i32,
    /// Cohorts whose window contains today.
    pub live: i32,
}

/// The detail page: the cohort plus the stat tiles, each counted from its
/// enrolments. Same definitions as the pathway figures, so "completion rate"
/// means one thing on both screens.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CohortDetailResponse {
    #[serde(flatten)]
    pub cohort: CohortResponse,
    pub completion_rate: i32,
    pub dropout_risk: i32,
    pub suspended: i32,
    /// Mean `enrolments.progress` across the roster, 0-100; 0 for an empty
    /// roster. The faculty detail's Average Progress tile.
    pub average_progress: i32,
}

/// What Create Cohort sends. `facultyIds` are `users` ids of faculty; the
/// slug is minted server-side and `published` starts false.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct CreateCohortRequest {
    pub pathway_slug: String,
    pub title: String,
    pub start_date: NaiveDate,
    pub end_date: NaiveDate,
    pub capacity: i32,
    #[serde(default)]
    pub faculty_ids: Vec<Uuid>,
}

/// The publish switch. `Option` so a missing key is the handler's 400.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpdateCohortRequest {
    #[serde(default)]
    pub published: Option<bool>,
}
