use serde::{Deserialize, Serialize};
use uuid::Uuid;

/// The learner-progress vocabulary, mirroring `enrolments_status_valid`.
///
/// `suspended` is an administrative state rather than a progress one, but the
/// design gives the roster a single status column, so it shares it — the same
/// note `lib/types/pathways.ts` carries.
pub const LEARNER_STATUSES: [&str; 5] = ["on-track", "completed", "behind", "at-risk", "suspended"];

/// Matches the de-facto frontend convention — `PAGE_SIZE = 10` in
/// `lib/mock/cohorts.ts`, `groups.ts` and `analytics.ts`.
pub const LEARNERS_PAGE_SIZE: i64 = 10;

/// One row of a pathway's roster.
///
/// `id` is the ENROLMENT id, not the user's. That is what the row checkboxes
/// and the bulk delete carry, matching `LearnerRow.id`, and it is why `userId`
/// rides alongside — confusing the two is how a "remove from pathway" becomes
/// a deleted account.
///
/// No `countryName`: it is derived from the ISO code through
/// `lib/data/countries.ts`, the same rule the initial schema states for
/// `country` and `timezone` — machine values stored, display derived.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LearnerResponse {
    pub id: Uuid,
    pub user_id: Uuid,
    pub name: String,
    pub email: String,
    pub country_code: String,
    pub github_handle: String,
    pub discord_handle: String,
    pub enrolled_on: chrono::DateTime<chrono::Utc>,
    pub progress: i32,
    pub homegroup: String,
    pub status: String,
    pub mode: String,
}

/// A page of the roster.
///
/// `page` is the EFFECTIVE page after the server clamped it. The frontend
/// cannot clamp before fetching — the clamp needs the total and the total
/// needs the fetch — so the server answers "is this a page number for this
/// record" and the render uses what comes back. `?page=999` therefore renders
/// page 1, which is what `asPage` already does for the fixture screens.
#[derive(Debug, Serialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct LearnerPageResponse {
    pub rows: Vec<LearnerResponse>,
    pub total: i32,
    pub total_pages: i32,
    pub page: i32,
}

#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct UpdateEnrolmentRequest {
    pub status: String,
}

/// Bulk removal.
///
/// POST rather than DELETE-with-a-body: a DELETE body is legal but poorly
/// supported by intermediaries and `fetch` semantics around it are murky.
#[derive(Debug, Deserialize, ts_rs::TS)]
#[serde(rename_all = "camelCase")]
#[ts(export)]
pub struct DeleteEnrolmentsRequest {
    pub ids: Vec<Uuid>,
}
