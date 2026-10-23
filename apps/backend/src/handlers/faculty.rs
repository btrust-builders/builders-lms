//! A faculty member's read-only view of the cohorts they teach, and of the
//! notices and events posted to everyone.
//!
//! Every cohort route here is narrowed to `my_cohort_ids` — the one place the
//! access rule is written — and then runs the same query the admin route runs,
//! with that scope passed in. A cohort that exists but is not the caller's
//! answers 404, exactly as a missing one does, so the routes cannot be used to
//! probe which slugs exist.
//!
//! Notices and events are NOT narrowed: faculty read every one, as admin does
//! (a product decision — staff need to know what learners were told). Their
//! routes call the admin handlers' shared reads unchanged.

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::handlers::cohorts::{cohort_detail, cohort_list, cohort_rows};
use crate::handlers::curriculum::db_err;
use crate::handlers::events::{calendar, event_by_id, CalendarQuery};
use crate::handlers::groups::group_rows;
use crate::handlers::learners::{roster_page, LearnerQuery, Roster};
use crate::handlers::notices::notice_list;
use crate::middleware::auth::FacultyUser;
use crate::models::cohort::{CohortDetailResponse, CohortListResponse, COHORT_FACULTY_ACTIVE};
use crate::models::enrolment::LearnerPageResponse;
use crate::models::event::{EventCalendarResponse, EventResponse};
use crate::models::group::CohortGroupResponse;
use crate::models::notice::NoticeListResponse;
use crate::AppState;

/// The cohorts this faculty member may read — their `Active` assignments —
/// or just the one with `slug`. An `Inactive` row keeps them on the cohort's
/// card but out of its data. THE access rule: every route goes through here.
async fn my_cohort_ids(
    state: &AppState,
    me: Uuid,
    slug: Option<&str>,
) -> Result<Vec<Uuid>, StatusCode> {
    sqlx::query_scalar!(
        "SELECT f.cohort_id
           FROM cohort_faculty f
           JOIN cohorts c ON c.id = f.cohort_id
          WHERE f.user_id = $1 AND f.status = $2
            AND ($3::text IS NULL OR c.slug = $3)",
        me,
        COHORT_FACULTY_ACTIVE,
        slug,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// One of the caller's cohorts by slug, or 404 — also when it exists but is
/// someone else's. One query: the slug and the ownership are checked together.
async fn my_cohort(state: &AppState, me: Uuid, slug: &str) -> Result<Uuid, StatusCode> {
    my_cohort_ids(state, me, Some(slug))
        .await?
        .into_iter()
        .next()
        .ok_or(StatusCode::NOT_FOUND)
}

/// The caller's cohorts, with the same counts the admin grid carries.
pub async fn list_my_cohorts(
    State(state): State<AppState>,
    me: FacultyUser,
) -> Result<Json<CohortListResponse>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None).await?;
    let cohorts = cohort_rows(&state, None, Some(&mine)).await?;
    Ok(Json(cohort_list(cohorts)))
}

/// One of the caller's cohorts, with its tiles.
pub async fn get_my_cohort(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortDetailResponse>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None).await?;
    cohort_detail(&state, &slug, Some(&mine)).await.map(Json)
}

/// A page of one of the caller's cohort rosters.
pub async fn list_my_cohort_learners(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let id = my_cohort(&state, me.id, &slug).await?;
    roster_page(&state, Roster::Cohorts(&[id]), query.page)
        .await
        .map(Json)
}

/// The homegroups of one of the caller's cohorts.
pub async fn list_my_cohort_groups(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<Vec<CohortGroupResponse>>, StatusCode> {
    let id = my_cohort(&state, me.id, &slug).await?;
    group_rows(&state, None, Some(&[id])).await.map(Json)
}

/// `?cohort=<slug>&page=` on My Students.
#[derive(Debug, Deserialize)]
pub struct StudentsQuery {
    #[serde(default)]
    pub cohort: Option<String>,
    #[serde(default)]
    pub page: Option<i64>,
}

/// My Students: every learner across the caller's cohorts, or one cohort's
/// when `?cohort=` names one of them.
pub async fn list_my_students(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<StudentsQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let cohorts = match query.cohort.as_deref() {
        Some(slug) => vec![my_cohort(&state, me.id, slug).await?],
        None => my_cohort_ids(&state, me.id, None).await?,
    };
    roster_page(&state, Roster::Cohorts(&cohorts), query.page)
        .await
        .map(Json)
}

/// The newest notices and their counts — the Notices & Events page, the
/// dashboard's Latest Notices and the sidebar badge.
pub async fn list_notices(
    State(state): State<AppState>,
    _me: FacultyUser,
) -> Result<Json<NoticeListResponse>, StatusCode> {
    notice_list(&state).await.map(Json)
}

/// The event calendar, `?month=` clamped as on the admin page.
pub async fn event_calendar(
    State(state): State<AppState>,
    _me: FacultyUser,
    Query(query): Query<CalendarQuery>,
) -> Result<Json<EventCalendarResponse>, StatusCode> {
    calendar(&state, query.month.as_deref()).await.map(Json)
}

/// One event, for the view modal.
pub async fn get_event(
    State(state): State<AppState>,
    _me: FacultyUser,
    Path(id): Path<Uuid>,
) -> Result<Json<EventResponse>, StatusCode> {
    event_by_id(&state, id).await.map(Json)
}
