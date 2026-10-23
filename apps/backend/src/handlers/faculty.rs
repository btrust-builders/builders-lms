//! A faculty member's view of the cohorts they teach and the learners in them,
//! and of the notices and events posted to everyone. Read-only, with one write:
//! flagging one of their own learners at-risk.
//!
//! Every cohort route here is narrowed to `my_cohort_ids` — the one place the
//! access rule is written — and then runs the same query the admin route runs,
//! with that scope passed in. A cohort that exists but is not the caller's
//! answers 404, exactly as a missing one does, so the routes cannot be used to
//! probe which slugs exist. A learner's enrolment goes through `my_enrolment`,
//! built on the same rule.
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

use crate::handlers::cohorts::{cohort_detail, cohort_faculty_by_cohort, cohort_list, cohort_rows};
use crate::handlers::curriculum::db_err;
use crate::handlers::events::{calendar, event_by_id, CalendarQuery};
use crate::handlers::groups::group_rows;
use crate::handlers::learners::{roster_page, roster_rows, LearnerQuery, Roster};
use crate::handlers::notices::notice_list;
use crate::middleware::auth::FacultyUser;
use crate::models::cohort::{CohortDetailResponse, CohortListResponse, COHORT_FACULTY_ACTIVE};
use crate::models::enrolment::{
    flag_note, EnrolmentFlagResponse, FlagEnrolmentRequest, LearnerPageResponse,
    ProfileCohortResponse, ProfileGroupResponse, StudentProfileResponse, UNFLAGGABLE_STATUSES,
};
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

/// One of the caller's learners' enrolments, with what the profile reads
/// beside the roster row — one read of the row, its user, pathway and cohort.
struct MyEnrolment {
    cohort_id: Uuid,
    group_id: Option<Uuid>,
    timezone: Option<String>,
    joined_on: chrono::DateTime<chrono::Utc>,
    pathway_title: String,
    cohort_slug: String,
    cohort_title: String,
}

/// One enrolment in one of the caller's cohorts, or 404 — also when it exists
/// but is someone else's learner. The access rule for the Student profile and
/// its flag, written on top of `my_cohort_ids` so it cannot drift from it.
async fn my_enrolment(state: &AppState, me: Uuid, id: Uuid) -> Result<MyEnrolment, StatusCode> {
    let mine = my_cohort_ids(state, me, None).await?;
    sqlx::query_as!(
        MyEnrolment,
        r#"SELECT e.cohort_id AS "cohort_id!", e.group_id, u.timezone,
                  u.created_at AS joined_on, p.title AS pathway_title,
                  c.slug AS cohort_slug, c.title AS cohort_title
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
             JOIN pathways p ON p.slug = e.pathway_slug
             JOIN cohorts c ON c.id = e.cohort_id
            WHERE e.id = $1 AND e.cohort_id = ANY($2)"#,
        id,
        &mine,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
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

/// The Student profile: the learner's roster row, what onboarding collected,
/// their pathway and cohort, their homegroup and its members, the cohort's
/// faculty and the flags on this enrolment. Four independent reads once the
/// scope (and the context with it) is known.
pub async fn get_my_student(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
) -> Result<Json<StudentProfileResponse>, StatusCode> {
    let enrolment = my_enrolment(&state, me.id, id).await?;
    let cohort = [enrolment.cohort_id];

    let (learner, group, flags, mut faculty) = tokio::try_join!(
        async {
            roster_rows(&state, Roster::Cohorts(&cohort), Some(&[id]), None, 0)
                .await?
                .into_iter()
                .next()
                .ok_or(StatusCode::NOT_FOUND)
        },
        profile_group(&state, enrolment.group_id),
        enrolment_flags(&state, id),
        cohort_faculty_by_cohort(&state, &cohort),
    )?;

    Ok(Json(StudentProfileResponse {
        can_flag: !UNFLAGGABLE_STATUSES.contains(&learner.status.as_str()),
        learner,
        timezone: enrolment.timezone,
        joined_on: enrolment.joined_on,
        pathway_title: enrolment.pathway_title,
        cohort: ProfileCohortResponse {
            slug: enrolment.cohort_slug,
            title: enrolment.cohort_title,
        },
        faculty: faculty.remove(&enrolment.cohort_id).unwrap_or_default(),
        group,
        flags,
    }))
}

/// The learner's homegroup with its members as roster rows, or `None` when
/// they have none.
async fn profile_group(
    state: &AppState,
    group_id: Option<Uuid>,
) -> Result<Option<ProfileGroupResponse>, StatusCode> {
    let Some(group_id) = group_id else {
        return Ok(None);
    };
    // In sequence, not joined: this already runs beside three other reads in
    // `get_my_student`, and a nested join would hold a fifth connection.
    // Optional: a group deleted since `my_enrolment` read its id (the FK sets
    // `group_id` NULL) is the unassigned state, not a 500.
    let Some(group) = sqlx::query!(
        "SELECT name, capacity FROM cohort_groups WHERE id = $1",
        group_id
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    else {
        return Ok(None);
    };
    let members = roster_rows(state, Roster::Group(group_id), None, None, 0).await?;
    Ok(Some(ProfileGroupResponse {
        name: group.name,
        capacity: group.capacity,
        members,
    }))
}

/// One enrolment's flags, newest first, each signed by its author.
async fn enrolment_flags(
    state: &AppState,
    enrolment_id: Uuid,
) -> Result<Vec<EnrolmentFlagResponse>, StatusCode> {
    sqlx::query_as!(
        EnrolmentFlagResponse,
        r#"SELECT f.id, f.note, f.created_at, COALESCE(u.name, '') AS "author!"
             FROM enrolment_flags f
             LEFT JOIN users u ON u.id = f.author_id
            WHERE f.enrolment_id = $1
         ORDER BY f.created_at DESC, f.id"#,
        enrolment_id,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// Flag one of the caller's learners at-risk: the status and the note, in one
/// transaction.
///
/// The access check runs INSIDE the transaction and locks what it relies on:
/// the enrolment row `FOR UPDATE` (so removing the learner from the cohort,
/// which clears `cohort_id`, waits) and the caller's assignment `FOR SHARE` (so
/// unassigning them waits). Checked before the transaction, as `my_enrolment`
/// does for reads, an admin change in between would let someone who had just
/// lost access still flag the learner. If the admin's write wins, the locked
/// SELECT re-reads the changed rows, finds no match, and the answer is 404.
///
/// 409 for a completed or suspended learner, read under the same lock. This
/// restates `my_cohort_ids`' rule (an Active assignment) in SQL because the
/// lock has to sit on those very rows.
pub async fn flag_my_student(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
    Json(req): Json<FlagEnrolmentRequest>,
) -> Result<Json<EnrolmentFlagResponse>, StatusCode> {
    let note = flag_note(&req.note).ok_or(StatusCode::BAD_REQUEST)?;

    let mut tx = state.db.begin().await.map_err(db_err)?;
    let status = sqlx::query_scalar!(
        r#"SELECT e.status
             FROM enrolments e
             JOIN cohort_faculty f
               ON f.cohort_id = e.cohort_id AND f.user_id = $2 AND f.status = $3
            WHERE e.id = $1
              FOR UPDATE OF e
              FOR SHARE OF f"#,
        id,
        me.id,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;
    if UNFLAGGABLE_STATUSES.contains(&status.as_str()) {
        return Err(StatusCode::CONFLICT);
    }

    sqlx::query!(
        "UPDATE enrolments SET status = 'at-risk', updated_at = NOW() WHERE id = $1",
        id,
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    let flag = sqlx::query_as!(
        EnrolmentFlagResponse,
        r#"INSERT INTO enrolment_flags (enrolment_id, author_id, note)
                VALUES ($1, $2, $3)
             RETURNING id, note, created_at,
                       COALESCE((SELECT name FROM users WHERE id = author_id), '') AS "author!""#,
        id,
        me.id,
        note,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    tx.commit().await.map_err(db_err)?;

    tracing::info!(enrolment = %id, flag = %flag.id, "learner flagged at-risk");
    Ok(Json(flag))
}
