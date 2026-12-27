//! A faculty member's view of the cohorts they teach, the learners in them and
//! the pathways those cohorts run, and of the notices and events posted to
//! everyone, their learners' submissions and their cohorts' live sessions.
//! Read-only, with three writes: flagging one of their own learners at-risk,
//! reviewing a submission, and marking a session's attendance.
//!
//! Every cohort route here is narrowed to `my_cohort_ids` — the one place the
//! access rule is written — and then runs the same query the admin route runs,
//! with that scope passed in. A cohort that exists but is not the caller's
//! answers 404, exactly as a missing one does, so the routes cannot be used to
//! probe which slugs exist. A learner's enrolment goes through `my_enrolment`,
//! and a pathway through `my_pathway` — the pathways of the caller's cohorts —
//! both built on the same rule.
//!
//! Notices and events are NOT narrowed: faculty read every one, as admin does
//! (a product decision — staff need to know what learners were told). Their
//! routes call the admin handlers' shared reads unchanged.

use std::collections::{BTreeSet, HashMap};

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::handlers::analytics::analytics_figures;
use crate::handlers::cohorts::{cohort_detail, cohort_faculty_by_cohort, cohort_list, cohort_rows};
use crate::handlers::curriculum::{curriculum_weeks, db_err};
use crate::handlers::events::{calendar, event_by_id, CalendarQuery};
use crate::handlers::groups::{group_id, group_rows};
use crate::handlers::learners::{optional_vocab, roster_page, roster_rows, LearnerQuery, Roster};
use crate::handlers::live_sessions::{
    latest_attendance, past_session_page, session_detail, sessions_overview, upcoming_sessions,
};
use crate::handlers::notices::notice_list;
use crate::handlers::overview::{pathway_overview, OverviewQuery};
use crate::handlers::pathways::pathway_detail;
use crate::handlers::submissions::{
    submission_detail, submission_page, submissions_overview, SubmissionFilters,
};
use crate::handlers::users::search_pattern;
use crate::middleware::auth::FacultyUser;
use crate::models::analytics::AnalyticsOverviewResponse;
use crate::models::cohort::{
    CohortDetailResponse, CohortFacultyResponse, CohortListResponse, COHORT_FACULTY_ACTIVE,
};
use crate::models::curriculum::CurriculumWeekResponse;
use crate::models::enrolment::{
    flag_note, percent, EnrolmentFlagResponse, FlagEnrolmentRequest, LearnerPageResponse,
    ProfileCohortResponse, ProfileGroupResponse, StudentProfileResponse, UNFLAGGABLE_STATUSES,
};
use crate::models::event::{EventCalendarResponse, EventResponse};
use crate::models::group::CohortGroupResponse;
use crate::models::live_session::{
    validate_marks, validate_schedule, CohortAttendanceResponse, LiveSessionDetailResponse,
    LiveSessionPageResponse, LiveSessionsOverviewResponse, MarkAttendanceRequest,
    ScheduleSessionRequest, ScheduledSessionResponse, SchedulingFacultyResponse,
    SchedulingHomegroupResponse, SchedulingLearnerResponse, SchedulingOptionsResponse,
    UpcomingSessionsResponse, PHASE_AFTER, STATUS_UPCOMING,
};
use crate::models::notice::NoticeListResponse;
use crate::models::overview::OverviewResponse;
use crate::models::pathway::{
    MyPathwayDetailResponse, MyPathwayListResponse, MyPathwayResponse, PathwayResponse,
};
use crate::models::submission::{
    validate_review, ReviewSubmissionRequest, SubmissionDetailResponse, SubmissionPageResponse,
    SubmissionsOverviewResponse, AUTHOR_FACULTY, STATUS_PENDING, SUBMISSION_STATUSES,
};
use crate::AppState;

/// One cohort the caller may read, with what the pathway pages name it by.
struct MyCohort {
    id: Uuid,
    pathway_slug: String,
    slug: String,
    title: String,
}

impl From<MyCohort> for ProfileCohortResponse {
    fn from(cohort: MyCohort) -> Self {
        Self {
            slug: cohort.slug,
            title: cohort.title,
        }
    }
}

/// The cohorts this faculty member may read — their `Active` assignments —
/// narrowed to the one with `slug` and/or to those on `pathway`. An `Inactive`
/// row keeps them on the cohort's card but out of its data. THE access rule:
/// every route goes through here. Oldest cohort first.
async fn my_cohorts(
    state: &AppState,
    me: Uuid,
    slug: Option<&str>,
    pathway: Option<&str>,
) -> Result<Vec<MyCohort>, StatusCode> {
    sqlx::query_as!(
        MyCohort,
        "SELECT c.id, c.pathway_slug, c.slug, c.title
           FROM cohort_faculty f
           JOIN cohorts c ON c.id = f.cohort_id
          WHERE f.user_id = $1 AND f.status = $2
            AND ($3::text IS NULL OR c.slug = $3)
            AND ($4::text IS NULL OR c.pathway_slug = $4)
       ORDER BY c.start_date, c.slug",
        me,
        COHORT_FACULTY_ACTIVE,
        slug,
        pathway,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// `my_cohorts`, ids only — what the cohort-scoped admin queries take.
async fn my_cohort_ids(
    state: &AppState,
    me: Uuid,
    slug: Option<&str>,
    pathway: Option<&str>,
) -> Result<Vec<Uuid>, StatusCode> {
    let cohorts = my_cohorts(state, me, slug, pathway).await?;
    Ok(cohorts.into_iter().map(|cohort| cohort.id).collect())
}

/// `my_cohort_ids` for a list filter: a `slug` or `pathway` that leaves none
/// of the caller's cohorts — someone else's, or not on that pathway — is a 404;
/// no filter over no cohorts is an empty scope.
async fn my_filtered_cohort_ids(
    state: &AppState,
    me: Uuid,
    slug: Option<&str>,
    pathway: Option<&str>,
) -> Result<Vec<Uuid>, StatusCode> {
    let cohorts = my_cohort_ids(state, me, slug, pathway).await?;
    if cohorts.is_empty() && (slug.is_some() || pathway.is_some()) {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(cohorts)
}

/// One of the caller's cohorts by slug, or 404 — also when it exists but is
/// someone else's. One query: the slug and the ownership are checked together.
async fn my_cohort(state: &AppState, me: Uuid, slug: &str) -> Result<Uuid, StatusCode> {
    my_cohort_ids(state, me, Some(slug), None)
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
    let mine = my_cohort_ids(state, me, None, None).await?;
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
    let mine = my_cohort_ids(&state, me.id, None, None).await?;
    let cohorts = cohort_rows(&state, None, Some(&mine)).await?;
    Ok(Json(cohort_list(cohorts)))
}

/// One of the caller's cohorts, with its tiles.
pub async fn get_my_cohort(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortDetailResponse>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None, None).await?;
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

/// Every homegroup of the caller's cohorts — the faculty Homegroups page,
/// which filters by its cohort tab as the admin index does.
pub async fn list_my_groups(
    State(state): State<AppState>,
    me: FacultyUser,
) -> Result<Json<Vec<CohortGroupResponse>>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None, None).await?;
    group_rows(&state, None, Some(&mine)).await.map(Json)
}

/// One of the caller's homegroups, for its detail page — 404 also when it
/// exists but is in someone else's cohort (the slug and scope in one query).
pub async fn get_my_group(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortGroupResponse>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None, None).await?;
    group_rows(&state, Some(&slug), Some(&mine))
        .await?
        .into_iter()
        .next()
        .map(Json)
        .ok_or(StatusCode::NOT_FOUND)
}

/// A page of one of the caller's homegroups' members — the same scope as
/// `get_my_group`, resolving only the id.
pub async fn list_my_group_members(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let mine = my_cohort_ids(&state, me.id, None, None).await?;
    let group = group_id(&state, &slug, Some(&mine)).await?;
    roster_page(&state, Roster::Group(group), query.page)
        .await
        .map(Json)
}

/// `?cohort=<slug>&pathway=<slug>&unassigned=true&page=` on My Students, a
/// pathway's Roster and the Homegroups page's Unassigned learners.
#[derive(Debug, Deserialize)]
pub struct StudentsQuery {
    #[serde(default)]
    pub cohort: Option<String>,
    #[serde(default)]
    pub pathway: Option<String>,
    /// Only learners in no homegroup.
    #[serde(default)]
    pub unassigned: bool,
    #[serde(default)]
    pub page: Option<i64>,
}

/// My Students: every learner across the caller's cohorts, narrowed to one of
/// them by `?cohort=` and/or to those on one pathway by `?pathway=` (the
/// pathway's Roster tab), and to those in no homegroup by `?unassigned=true`.
/// A filter that leaves none of the caller's cohorts — someone else's,
/// unknown, or a cohort on another pathway — is the 404.
pub async fn list_my_students(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<StudentsQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let cohorts = my_filtered_cohort_ids(
        &state,
        me.id,
        query.cohort.as_deref(),
        query.pathway.as_deref(),
    )
    .await?;
    let roster = if query.unassigned {
        Roster::Ungrouped(&cohorts)
    } else {
        Roster::Cohorts(&cohorts)
    };
    roster_page(&state, roster, query.page).await.map(Json)
}

/// `?cohort=<slug>&group=<slug>` on the faculty Analytics page; both optional.
#[derive(Debug, Deserialize)]
pub struct AnalyticsQuery {
    #[serde(default)]
    pub cohort: Option<String>,
    #[serde(default)]
    pub group: Option<String>,
}

/// The admin overview's figures over the caller's cohorts' enrolments,
/// narrowed to one cohort and/or one homegroup. A cohort that is not theirs,
/// or a homegroup outside the (narrowed) cohorts, is a 404 like a missing one.
/// Cohort enrolments are all live, so the self-paced counts are always 0.
pub async fn get_my_analytics(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<AnalyticsOverviewResponse>, StatusCode> {
    let cohorts = my_filtered_cohort_ids(&state, me.id, query.cohort.as_deref(), None).await?;
    let group = match query.group.as_deref() {
        Some(slug) => Some(group_id(&state, slug, Some(&cohorts)).await?),
        None => None,
    };
    analytics_figures(&state, Some(&cohorts), group)
        .await
        .map(Json)
}

/// The caller's cohorts on one pathway, or 404 — also when the pathway exists
/// but none of their cohorts runs it. The access rule for every pathway route.
async fn my_pathway(state: &AppState, me: Uuid, slug: &str) -> Result<Vec<MyCohort>, StatusCode> {
    let mine = my_cohorts(state, me, None, Some(slug)).await?;
    if mine.is_empty() {
        return Err(StatusCode::NOT_FOUND);
    }
    Ok(mine)
}

/// The pathways of the caller's cohorts — the faculty Pathways index. Every
/// status is listed: a cohort can run on a Draft pathway, and the card's badge
/// says so. The figures are pathway-wide counts (see `MyPathwayResponse`), one
/// grouped pass per table.
pub async fn list_my_pathways(
    State(state): State<AppState>,
    me: FacultyUser,
) -> Result<Json<MyPathwayListResponse>, StatusCode> {
    let mine = my_cohorts(&state, me.id, None, None).await?;
    let slugs: Vec<&str> = mine.iter().map(|c| c.pathway_slug.as_str()).collect();
    let rows = sqlx::query!(
        r#"SELECT p.slug, p.title, p.description, p.level, p.status,
                  p.duration_weeks AS weeks, p.modes, p.cover_url,
                  e.learners AS "learners!", e.completed AS "completed!",
                  w.total AS "weeks_total!", w.published AS "weeks_published!",
                  l.lectures AS "lectures!"
             FROM pathways p
            CROSS JOIN LATERAL (
                  SELECT count(*) AS learners,
                         count(*) FILTER (WHERE status = 'completed') AS completed
                    FROM enrolments WHERE pathway_slug = p.slug) e
            CROSS JOIN LATERAL (
                  SELECT count(*) AS total, count(*) FILTER (WHERE published) AS published
                    FROM pathway_weeks WHERE pathway_slug = p.slug) w
            CROSS JOIN LATERAL (
                  SELECT count(*) AS lectures
                    FROM pathway_lectures pl
                    JOIN pathway_weeks pw ON pw.id = pl.week_id
                   WHERE pw.pathway_slug = p.slug) l
            WHERE p.slug = ANY($1)
         ORDER BY p.title, p.slug"#,
        &slugs as &[&str],
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let mut cohorts: HashMap<String, Vec<ProfileCohortResponse>> = HashMap::new();
    for cohort in mine {
        cohorts
            .entry(cohort.pathway_slug.clone())
            .or_default()
            .push(cohort.into());
    }
    let pathways = rows
        .into_iter()
        .map(|row| MyPathwayResponse {
            cohorts: cohorts.remove(&row.slug).unwrap_or_default(),
            learners: row.learners as i32,
            completed: row.completed as i32,
            completion_rate: percent(row.completed, row.learners),
            weeks_total: row.weeks_total as i32,
            weeks_published: row.weeks_published as i32,
            lectures: row.lectures as i32,
            pathway: PathwayResponse {
                slug: row.slug,
                title: row.title,
                description: row.description,
                level: row.level,
                status: row.status,
                weeks: row.weeks,
                modes: row.modes,
                cover_url: row.cover_url,
            },
        })
        .collect();
    Ok(Json(MyPathwayListResponse { pathways }))
}

/// One of the caller's pathways: the admin detail (pathway-wide figures), the
/// caller's cohorts on it, and those cohorts' teaching team.
pub async fn get_my_pathway(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<MyPathwayDetailResponse>, StatusCode> {
    let mine = my_pathway(&state, me.id, &slug).await?;
    let ids: Vec<Uuid> = mine.iter().map(|c| c.id).collect();
    let (detail, by_cohort) = tokio::try_join!(
        pathway_detail(&state, &slug),
        cohort_faculty_by_cohort(&state, &ids),
    )?;
    Ok(Json(MyPathwayDetailResponse {
        detail,
        cohorts: mine.into_iter().map(Into::into).collect(),
        faculty: teaching_team(&ids, by_cohort),
    }))
}

/// Everyone assigned to `cohorts`, once each — a person teaching two of them is
/// one card, placed where they first appear (`cohorts` is oldest first). The
/// card shows their Active assignment if they have one: Inactive on an old
/// cohort but teaching a newer one is Active on this pathway. Someone Inactive
/// everywhere stays listed, badged Inactive, as on the cohort page.
fn teaching_team(
    cohorts: &[Uuid],
    mut by_cohort: HashMap<Uuid, Vec<CohortFacultyResponse>>,
) -> Vec<CohortFacultyResponse> {
    let mut team: Vec<CohortFacultyResponse> = Vec::new();
    let mut at: HashMap<Uuid, usize> = HashMap::new();
    for person in cohorts
        .iter()
        .flat_map(|id| by_cohort.remove(id).unwrap_or_default())
    {
        match at.get(&person.user_id) {
            None => {
                at.insert(person.user_id, team.len());
                team.push(person);
            }
            Some(&i)
                if team[i].status != COHORT_FACULTY_ACTIVE
                    && person.status == COHORT_FACULTY_ACTIVE =>
            {
                team[i] = person;
            }
            Some(_) => {}
        }
    }
    team
}

/// One of the caller's pathways' Overview, in `?mode=` — the pathway-level
/// part only (see `pathway_overview`).
pub async fn get_my_pathway_overview(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
    Query(query): Query<OverviewQuery>,
) -> Result<Json<OverviewResponse>, StatusCode> {
    let requested = query.mode()?;
    my_pathway(&state, me.id, &slug).await?;
    pathway_overview(&state, &slug, requested).await.map(Json)
}

/// One of the caller's pathways' curriculum — weeks and lectures, published or
/// not: faculty are staff, and a Locked week is shown as Locked.
pub async fn get_my_pathway_curriculum(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<Vec<CurriculumWeekResponse>>, StatusCode> {
    my_pathway(&state, me.id, &slug).await?;
    curriculum_weeks(&state, &slug).await.map(Json)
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
        "SELECT slug, name, capacity FROM cohort_groups WHERE id = $1",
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
        slug: group.slug,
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

/// `?cohort=<slug>` on the Submissions overview.
#[derive(Debug, Deserialize)]
pub struct SubmissionsOverviewQuery {
    #[serde(default)]
    pub cohort: Option<String>,
}

/// The Submissions tiles and the oldest pending submissions, across the
/// caller's cohorts or one of them — the list page, the dashboard and the
/// cohort Submissions tab. A cohort that is not theirs is a 404.
pub async fn get_my_submissions_overview(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<SubmissionsOverviewQuery>,
) -> Result<Json<SubmissionsOverviewResponse>, StatusCode> {
    let cohorts = my_filtered_cohort_ids(&state, me.id, query.cohort.as_deref(), None).await?;
    submissions_overview(&state, &cohorts).await.map(Json)
}

/// `?cohort=<slug>&status=&q=&enrolment=<uuid>&page=` on the Submission Queue.
#[derive(Debug, Deserialize)]
pub struct SubmissionsQuery {
    #[serde(default)]
    pub cohort: Option<String>,
    #[serde(default)]
    pub status: Option<String>,
    #[serde(default)]
    pub q: Option<String>,
    /// One learner's submissions — the roster's "View submissions".
    #[serde(default)]
    pub enrolment: Option<Uuid>,
    #[serde(default)]
    pub page: Option<i64>,
}

/// The Submission Queue: pending first, then newest. A blank `status` is no
/// filter and an unknown one a 400, as on the user directory; a cohort outside
/// the caller's is a 404. An enrolment outside their (narrowed) cohorts
/// matches no rows, and the page's `learner` names it only when it is in them.
pub async fn list_my_submissions(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<SubmissionsQuery>,
) -> Result<Json<SubmissionPageResponse>, StatusCode> {
    let status = optional_vocab(query.status.as_deref(), &SUBMISSION_STATUSES)?;
    let cohorts = my_filtered_cohort_ids(&state, me.id, query.cohort.as_deref(), None).await?;
    let filters = SubmissionFilters {
        status,
        pattern: search_pattern(query.q.as_deref()),
        enrolment: query.enrolment,
    };
    submission_page(&state, &cohorts, &filters, query.page)
        .await
        .map(Json)
}

/// One submission in the caller's cohorts, for the Review Submission page.
pub async fn get_my_submission(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
) -> Result<Json<SubmissionDetailResponse>, StatusCode> {
    submission_detail(&state, id, me.id).await.map(Json)
}

/// Review one of the caller's learners' submissions: the scores, the status
/// and reviewer, and the feedback as a thread message, in one transaction.
///
/// Locked as `flag_my_student` is, for the same reason: the enrolment and the
/// caller's Active assignment `FOR SHARE` (removing the learner from the
/// cohort, or unassigning the caller, waits), then the submission row
/// `FOR UPDATE` (two reviewers cannot both pass the pending check).
///
/// In that order, in two statements: deleting an enrolment locks it and then
/// cascades to its submissions, so locking the submission first — which one
/// statement leaves to the planner — can deadlock against an admin's delete. 404 when the
/// submission is not in their cohorts; 409 unless it is pending; 422 when
/// `validate_review` refuses it.
pub async fn review_my_submission(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
    Json(req): Json<ReviewSubmissionRequest>,
) -> Result<StatusCode, StatusCode> {
    let mut tx = state.db.begin().await.map_err(db_err)?;
    // Scope first, locking the enrolment and the assignment but not the
    // submission — the order an enrolment delete takes them in.
    sqlx::query!(
        "SELECT e.id
           FROM submissions s
           JOIN enrolments e ON e.id = s.enrolment_id
           JOIN cohort_faculty f
             ON f.cohort_id = e.cohort_id AND f.user_id = $2 AND f.status = $3
          WHERE s.id = $1
            FOR SHARE OF e, f",
        id,
        me.id,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;
    // Then the submission. The rubric is a scalar subquery: `FOR UPDATE`
    // cannot share a level with an aggregate.
    let current = sqlx::query!(
        r#"SELECT s.status, s.attempt, a.max_attempts,
                  COALESCE((SELECT array_agg(c.id ORDER BY c.position)
                              FROM assignment_criteria c
                             WHERE c.assignment_id = s.assignment_id), '{}')
                      AS "criteria!"
             FROM submissions s
             JOIN assignments a ON a.id = s.assignment_id
            WHERE s.id = $1
              FOR UPDATE OF s"#,
        id,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;
    if current.status != STATUS_PENDING {
        return Err(StatusCode::CONFLICT);
    }

    let feedback = validate_review(
        &req,
        &current.criteria,
        current.attempt,
        current.max_attempts,
    )
    .map_err(|error| {
        tracing::info!(submission = %id, ?error, "review refused");
        StatusCode::UNPROCESSABLE_ENTITY
    })?;
    let status = req.decision.status();

    let (criterion_ids, scores): (Vec<Uuid>, Vec<i16>) = req
        .scores
        .iter()
        .map(|score| (score.criterion_id, score.score))
        .unzip();
    sqlx::query!(
        "INSERT INTO submission_scores (submission_id, criterion_id, score)
              SELECT $1, criterion_id, score
                FROM unnest($2::uuid[], $3::int2[]) AS t(criterion_id, score)
         ON CONFLICT (submission_id, criterion_id) DO UPDATE SET score = EXCLUDED.score",
        id,
        &criterion_ids,
        &scores,
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    sqlx::query!(
        "UPDATE submissions SET status = $2, reviewed_by = $3, reviewed_at = NOW()
          WHERE id = $1",
        id,
        status,
        me.id,
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;

    if !feedback.is_empty() {
        sqlx::query!(
            "INSERT INTO submission_messages (submission_id, author_id, author_role, body)
                  VALUES ($1, $2, $3, $4)",
            id,
            me.id,
            AUTHOR_FACULTY,
            feedback,
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }
    tx.commit().await.map_err(db_err)?;

    tracing::info!(submission = %id, status, "submission reviewed");
    Ok(StatusCode::NO_CONTENT)
}

/// `?cohort=<slug>&page=` on Past Sessions.
#[derive(Debug, Deserialize)]
pub struct SessionsQuery {
    #[serde(default)]
    pub cohort: Option<String>,
    #[serde(default)]
    pub page: Option<i64>,
}

/// The Live Sessions index: upcoming sessions, Attendance by Week (with its
/// cohort's homegroups) and the next session's checklist, across the caller's
/// cohorts.
pub async fn get_my_sessions_overview(
    State(state): State<AppState>,
    me: FacultyUser,
) -> Result<Json<LiveSessionsOverviewResponse>, StatusCode> {
    let cohorts = my_cohort_ids(&state, me.id, None, None).await?;
    sessions_overview(&state, &cohorts).await.map(Json)
}

/// One of the caller's cohorts' upcoming sessions — its Scheduled Sessions
/// tab, which draws only those, so not the whole overview.
pub async fn get_my_cohort_sessions(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<UpcomingSessionsResponse>, StatusCode> {
    let id = my_cohort(&state, me.id, &slug).await?;
    upcoming_sessions(&state, &[id]).await.map(Json)
}

/// One of the caller's cohorts' most recent register — its Attendance tile,
/// read on every tab of the cohort page, so it is its own small read rather
/// than the whole sessions overview.
pub async fn get_my_cohort_attendance(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<CohortAttendanceResponse>, StatusCode> {
    let id = my_cohort(&state, me.id, &slug).await?;
    let latest = latest_attendance(&state, id).await?;
    Ok(Json(CohortAttendanceResponse { latest }))
}

/// Past Sessions, newest first.
pub async fn list_my_past_sessions(
    State(state): State<AppState>,
    me: FacultyUser,
    Query(query): Query<SessionsQuery>,
) -> Result<Json<LiveSessionPageResponse>, StatusCode> {
    let cohorts = my_filtered_cohort_ids(&state, me.id, query.cohort.as_deref(), None).await?;
    past_session_page(&state, &cohorts, query.page)
        .await
        .map(Json)
}

/// One session in the caller's cohorts, for Live Session Details.
pub async fn get_my_session(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
) -> Result<Json<LiveSessionDetailResponse>, StatusCode> {
    session_detail(&state, id, me.id).await.map(Json)
}

/// Mark learners present or absent on one of the caller's sessions, in one
/// transaction.
///
/// Locked as `review_my_submission` is: the caller's Active assignment
/// `FOR SHARE` (unassigning them waits), then the marked enrolments
/// `FOR SHARE` (removing one from the cohort waits) — enrolments before the
/// register rows, the order an enrolment delete cascades in. 404 when the
/// session is not in their cohorts; 409 before it starts; 422 when
/// `validate_marks` refuses the marks or one is not in the session's audience.
///
/// Re-sending a mark changes nothing — not even `marked_at`. With
/// `unmarked_only` (Mark all present) an existing mark is never changed, so a
/// stale page cannot overwrite an absence recorded since it loaded.
pub async fn mark_my_session_attendance(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(id): Path<Uuid>,
    Json(req): Json<MarkAttendanceRequest>,
) -> Result<StatusCode, StatusCode> {
    validate_marks(&req.marks).map_err(|error| {
        tracing::info!(session = %id, ?error, "attendance refused");
        StatusCode::UNPROCESSABLE_ENTITY
    })?;

    let mut tx = state.db.begin().await.map_err(db_err)?;
    let session = sqlx::query!(
        r#"SELECT s.cohort_id, t.status AS "status!"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
             JOIN cohort_faculty f
               ON f.cohort_id = s.cohort_id AND f.user_id = $2 AND f.status = $3
            WHERE s.id = $1
              FOR SHARE OF f"#,
        id,
        me.id,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;
    if session.status == STATUS_UPCOMING {
        return Err(StatusCode::CONFLICT);
    }

    let (enrolments, statuses): (Vec<Uuid>, Vec<&str>) = req
        .marks
        .iter()
        .map(|mark| (mark.enrolment_id, mark.status.as_str()))
        .unzip();
    // Every learner must be in the session's audience — its cohort, all of it
    // or the learners chosen for it. The audience rule is written on the
    // locked row itself, not read through `live_session_audience`: when a
    // removal from the cohort commits while this waits for the lock, Postgres
    // rechecks only the locked row's own conditions against its new version,
    // and the view's separate scan of `enrolments` would still see the learner
    // in the cohort.
    let in_audience = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM (SELECT 1 FROM enrolments e
                     JOIN live_sessions s ON s.id = $2
                    WHERE e.id = ANY($1)
                      AND e.cohort_id = s.cohort_id
                      AND (s.open_to_all
                           OR EXISTS (SELECT 1 FROM live_session_participants p
                                       WHERE p.session_id = s.id AND p.enrolment_id = e.id))
                      FOR SHARE OF e) e"#,
        &enrolments,
        id,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    if in_audience != enrolments.len() as i64 {
        tracing::info!(session = %id, "attendance refused: learner outside the session's audience");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    // In enrolment order, whatever order the request listed them in: each row
    // is locked as it is upserted (even one `unmarked_only` then leaves), so
    // two saves of overlapping learners in opposite orders would deadlock and
    // one would fail. One order for every save means the second just waits.
    sqlx::query!(
        "INSERT INTO live_session_attendance (session_id, enrolment_id, status, marked_by)
              SELECT $1, enrolment_id, status, $4
                FROM unnest($2::uuid[], $3::text[]) AS t(enrolment_id, status)
            ORDER BY enrolment_id
         ON CONFLICT (session_id, enrolment_id) DO UPDATE
                 SET status = EXCLUDED.status, marked_by = EXCLUDED.marked_by,
                     marked_at = NOW()
               WHERE NOT $5
                 AND live_session_attendance.status IS DISTINCT FROM EXCLUDED.status",
        id,
        &enrolments,
        &statuses as &[&str],
        me.id,
        req.unmarked_only,
    )
    .execute(&mut *tx)
    .await
    .map_err(db_err)?;
    tx.commit().await.map_err(db_err)?;

    tracing::info!(session = %id, marks = enrolments.len(), "attendance marked");
    Ok(StatusCode::NO_CONTENT)
}

/// What Schedule Live Session needs of one of the caller's cohorts: every
/// learner with their homegroup, the Active faculty (facilitators) and the
/// homegroups. 404 for a cohort that is not theirs.
pub async fn get_my_cohort_scheduling(
    State(state): State<AppState>,
    me: FacultyUser,
    Path(slug): Path<String>,
) -> Result<Json<SchedulingOptionsResponse>, StatusCode> {
    let cohort = my_cohort(&state, me.id, &slug).await?;
    let learners = sqlx::query_as!(
        SchedulingLearnerResponse,
        r#"SELECT e.id AS enrolment_id, u.name, g.id AS "group_id?", g.name AS "group_name?"
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
             LEFT JOIN cohort_groups g ON g.id = e.group_id
            WHERE e.cohort_id = $1
         ORDER BY u.name, e.id"#,
        cohort,
    )
    .fetch_all(&state.db);
    let faculty = sqlx::query_as!(
        SchedulingFacultyResponse,
        "SELECT u.id AS user_id, u.name
           FROM cohort_faculty f
           JOIN users u ON u.id = f.user_id
          WHERE f.cohort_id = $1 AND f.status = $2
       ORDER BY u.name, u.id",
        cohort,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_all(&state.db);
    let homegroups = sqlx::query_as!(
        SchedulingHomegroupResponse,
        "SELECT id, name FROM cohort_groups WHERE cohort_id = $1 ORDER BY name, id",
        cohort,
    )
    .fetch_all(&state.db);
    let (learners, faculty, homegroups) =
        tokio::try_join!(learners, faculty, homegroups).map_err(db_err)?;
    Ok(Json(SchedulingOptionsResponse {
        learners,
        faculty,
        homegroups,
    }))
}

/// The session a wizard run (`submission_key`) already published, if the
/// caller published it. A key of someone else's is a 409 — keys are random
/// per draft, so it is never a retry of theirs.
async fn published_with(state: &AppState, key: Uuid, me: Uuid) -> Result<Option<Uuid>, StatusCode> {
    let row = sqlx::query!(
        "SELECT id, created_by FROM live_sessions WHERE submission_key = $1",
        key,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;
    match row {
        None => Ok(None),
        Some(row) if row.created_by == Some(me) => Ok(Some(row.id)),
        Some(_) => Err(StatusCode::CONFLICT),
    }
}

/// Each id once, in id order — the order rows are locked in.
fn sorted_ids(ids: impl Iterator<Item = Uuid>) -> Vec<Uuid> {
    ids.collect::<BTreeSet<_>>().into_iter().collect()
}

/// Schedule Live Session — Figma 13728:178812's Save & Publish: the session
/// and everything the wizard set up for it, in one transaction.
///
/// Locked as the other faculty writes are: the caller's Active assignment to
/// the cohort `FOR SHARE` (unassigning them waits), then every learner named —
/// participants and breakout members — `FOR SHARE`, in id order (removing one
/// from the cohort waits).
///
/// 404 when the cohort is not theirs. 422 when `validate_schedule` refuses it,
/// the date is outside the cohort's dates, the start has passed, the zone is
/// unknown, or a learner, facilitator or homegroup is not the cohort's. 201
/// with the new session's id — or 200 with the one already made, when this
/// `submission_key` published before (a retry after a lost response).
pub async fn schedule_my_session(
    State(state): State<AppState>,
    me: FacultyUser,
    Json(mut req): Json<ScheduleSessionRequest>,
) -> Result<(StatusCode, Json<ScheduledSessionResponse>), StatusCode> {
    validate_schedule(&mut req).map_err(|error| {
        tracing::info!(cohort = %req.cohort, ?error, "schedule refused");
        StatusCode::UNPROCESSABLE_ENTITY
    })?;

    // This wizard run published already (a retry after a lost response):
    // answer with the session it made rather than make a second.
    if let Some(id) = published_with(&state, req.submission_key, me.id).await? {
        return Ok((StatusCode::OK, Json(ScheduledSessionResponse { id })));
    }

    // A zone Postgres knows: `AT TIME ZONE` refuses an unknown one with 22023,
    // the only error this statement can be the request's fault for. Asked
    // before the transaction, so it holds no lock.
    sqlx::query_scalar!(r#"SELECT NOW() AT TIME ZONE $1 AS "at!""#, &req.timezone)
        .fetch_one(&state.db)
        .await
        .map_err(|error| match &error {
            sqlx::Error::Database(db) if db.code().as_deref() == Some("22023") => {
                tracing::info!(cohort = %req.cohort, "schedule refused: unknown time zone");
                StatusCode::UNPROCESSABLE_ENTITY
            }
            _ => db_err(error),
        })?;

    let mut tx = state.db.begin().await.map_err(db_err)?;
    let cohort = sqlx::query!(
        "SELECT c.id, c.start_date, c.end_date
           FROM cohorts c
           JOIN cohort_faculty f
             ON f.cohort_id = c.id AND f.user_id = $2 AND f.status = $3
          WHERE c.slug = $1
            FOR SHARE OF f",
        &req.cohort,
        me.id,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;
    if req.date < cohort.start_date || req.date > cohort.end_date {
        tracing::info!(cohort = %req.cohort, "schedule refused: date outside the cohort");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    let learners = sorted_ids(
        req.participants
            .iter()
            .chain(req.breakouts.iter().flat_map(|b| b.members.iter()))
            .copied(),
    );
    let facilitators = sorted_ids(req.breakouts.iter().filter_map(|b| b.facilitator_id));
    let homegroups = sorted_ids(req.breakouts.iter().filter_map(|b| b.homegroup_id));

    // The start, in its own zone, still to come — and the end after it as
    // instants, not only as wall-clock times: across a spring-forward gap
    // 02:30–03:15 is 07:30–07:15 UTC in New York, a session that would go
    // from upcoming straight to ended.
    let when = sqlx::query!(
        r#"SELECT ($1::date + $2::time) AT TIME ZONE $4 > NOW() AS "upcoming!",
                  ($1::date + $3::time) AT TIME ZONE $4
                      > ($1::date + $2::time) AT TIME ZONE $4 AS "ends_after!""#,
        req.date,
        req.start_time,
        req.end_time,
        &req.timezone,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    if !when.upcoming {
        tracing::info!(cohort = %req.cohort, "schedule refused: the start has passed");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }
    if !when.ends_after {
        tracing::info!(cohort = %req.cohort, "schedule refused: ends before it starts in its zone");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    // What the session will point at is locked until it commits, in a fixed
    // order — the caller's assignment (above), the homegroups, the
    // facilitators' assignments, then the learners — each before the rows a
    // delete of it cascades or nulls into. So deleting a homegroup (which
    // then clears its learners' `group_id`) waits for this rather than
    // deadlocking with it, and no facilitator is unassigned between this
    // check and the commit.
    let homegroups_known = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM (SELECT 1 FROM cohort_groups
                    WHERE cohort_id = $1 AND id = ANY($2)
                 ORDER BY id
                      FOR KEY SHARE) g"#,
        cohort.id,
        &homegroups,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    let facilitators_known = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM (SELECT 1 FROM cohort_faculty
                    WHERE cohort_id = $1 AND user_id = ANY($2) AND status = $3
                 ORDER BY user_id
                      FOR SHARE) f"#,
        cohort.id,
        &facilitators,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    if homegroups_known != homegroups.len() as i64
        || facilitators_known != facilitators.len() as i64
    {
        tracing::info!(cohort = %req.cohort, "schedule refused: facilitator or homegroup not the cohort's");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    // Every learner named, the cohort's, locked in id order.
    let found = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM (SELECT 1 FROM enrolments
                    WHERE id = ANY($1) AND cohort_id = $2
                 ORDER BY id
                      FOR SHARE) e"#,
        &learners,
        cohort.id,
    )
    .fetch_one(&mut *tx)
    .await
    .map_err(db_err)?;
    if found != learners.len() as i64 {
        tracing::info!(cohort = %req.cohort, "schedule refused: learner outside the cohort");
        return Err(StatusCode::UNPROCESSABLE_ENTITY);
    }

    let id = sqlx::query_scalar!(
        "INSERT INTO live_sessions (cohort_id, title, held_on, starts_at, ends_at, timezone,
                                    location, capacity, description, created_by, open_to_all,
                                    submission_key)
              VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (submission_key) DO NOTHING
           RETURNING id",
        cohort.id,
        &req.title,
        req.date,
        req.start_time,
        req.end_time,
        &req.timezone,
        &req.location,
        req.capacity,
        &req.description,
        me.id,
        req.open_to_all,
        req.submission_key,
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(db_err)?;
    let Some(id) = id else {
        // The same run's other request committed first: answer as it did.
        drop(tx);
        let id = published_with(&state, req.submission_key, me.id)
            .await?
            .ok_or(StatusCode::CONFLICT)?;
        return Ok((StatusCode::OK, Json(ScheduledSessionResponse { id })));
    };

    if !req.agenda.is_empty() {
        let (agenda, minutes): (Vec<&str>, Vec<i16>) = req
            .agenda
            .iter()
            .map(|item| (item.title.as_str(), item.minutes))
            .unzip();
        sqlx::query!(
            "INSERT INTO live_session_agenda_items (session_id, position, title, minutes)
                  SELECT $1, (a.ord - 1)::int, a.title, a.minutes
                    FROM unnest($2::text[], $3::int2[]) WITH ORDINALITY AS a(title, minutes, ord)",
            id,
            &agenda as &[&str],
            &minutes,
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    if !req.checklist.is_empty() {
        sqlx::query!(
            "INSERT INTO live_session_checklist_items (session_id, phase, position, label)
                  SELECT $1, $2, (i.ord - 1)::int, i.label
                    FROM unnest($3::text[]) WITH ORDINALITY AS i(label, ord)",
            id,
            PHASE_AFTER,
            &req.checklist,
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    if !req.resources.is_empty() {
        let (titles, urls): (Vec<&str>, Vec<&str>) = req
            .resources
            .iter()
            .map(|r| (r.title.as_str(), r.url.as_str()))
            .unzip();
        sqlx::query!(
            "INSERT INTO live_session_resources (session_id, position, title, url)
                  SELECT $1, (r.ord - 1)::int, r.title, r.url
                    FROM unnest($2::text[], $3::text[]) WITH ORDINALITY AS r(title, url, ord)",
            id,
            &titles as &[&str],
            &urls as &[&str],
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    if !req.open_to_all {
        sqlx::query!(
            "INSERT INTO live_session_participants (session_id, enrolment_id)
                  SELECT $1, p FROM unnest($2::uuid[]) AS p ORDER BY p",
            id,
            &req.participants,
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    if !req.breakouts.is_empty() {
        let names: Vec<&str> = req.breakouts.iter().map(|b| b.name.as_str()).collect();
        let groups: Vec<Option<Uuid>> = req.breakouts.iter().map(|b| b.homegroup_id).collect();
        let leads: Vec<Option<Uuid>> = req.breakouts.iter().map(|b| b.facilitator_id).collect();
        let created = sqlx::query!(
            r#"INSERT INTO live_session_breakouts (session_id, position, name, cohort_group_id,
                                                  facilitator_id)
                    SELECT $1, (b.ord - 1)::int, b.name, b.grp, b.lead
                      FROM unnest($2::text[], $3::uuid[], $4::uuid[])
                           WITH ORDINALITY AS b(name, grp, lead, ord)
                 RETURNING id, position"#,
            id,
            &names as &[&str],
            &groups as &[Option<Uuid>],
            &leads as &[Option<Uuid>],
        )
        .fetch_all(&mut *tx)
        .await
        .map_err(db_err)?;
        let (breakout_ids, members): (Vec<Uuid>, Vec<Uuid>) = created
            .iter()
            .flat_map(|row| {
                req.breakouts[row.position as usize]
                    .members
                    .iter()
                    .map(move |member| (row.id, *member))
            })
            .unzip();
        sqlx::query!(
            "INSERT INTO live_session_breakout_members (breakout_id, enrolment_id)
                  SELECT b, m FROM unnest($1::uuid[], $2::uuid[]) AS t(b, m)",
            &breakout_ids,
            &members,
        )
        .execute(&mut *tx)
        .await
        .map_err(db_err)?;
    }

    tx.commit().await.map_err(db_err)?;
    tracing::info!(session = %id, cohort = %req.cohort, "live session scheduled");
    Ok((StatusCode::CREATED, Json(ScheduledSessionResponse { id })))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn person(user_id: Uuid, role: &str) -> CohortFacultyResponse {
        CohortFacultyResponse {
            id: Uuid::new_v4(),
            user_id,
            name: role.to_string(),
            handle: role.to_string(),
            role: role.to_string(),
            status: COHORT_FACULTY_ACTIVE.to_string(),
            added_on: chrono::NaiveDate::default(),
        }
    }

    fn inactive(user_id: Uuid, role: &str) -> CohortFacultyResponse {
        CohortFacultyResponse {
            status: "Inactive".to_string(),
            ..person(user_id, role)
        }
    }

    #[test]
    fn teaching_team_lists_each_person_once_in_cohort_order() {
        let (first, second, absent) = (Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4());
        let (ana, ben, cal) = (Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4());
        let by_cohort = HashMap::from([
            (second, vec![person(ben, "second"), person(cal, "second")]),
            (first, vec![person(ana, "first"), person(ben, "first")]),
        ]);

        let team = teaching_team(&[first, second, absent], by_cohort);

        let seen: Vec<_> = team.iter().map(|p| (p.user_id, p.role.as_str())).collect();
        // Ben teaches both: once, with his first (oldest) cohort's assignment.
        assert_eq!(seen, [(ana, "first"), (ben, "first"), (cal, "second")]);
    }

    #[test]
    fn teaching_team_prefers_an_active_assignment() {
        let (first, second) = (Uuid::new_v4(), Uuid::new_v4());
        let (dee, eve) = (Uuid::new_v4(), Uuid::new_v4());
        let by_cohort = HashMap::from([
            (first, vec![inactive(dee, "first"), inactive(eve, "first")]),
            (second, vec![person(dee, "second"), inactive(eve, "second")]),
        ]);

        let team = teaching_team(&[first, second], by_cohort);

        let seen: Vec<_> = team
            .iter()
            .map(|p| (p.user_id, p.role.as_str(), p.status.as_str()))
            .collect();
        // Dee: Inactive on the old cohort, Active on the newer — Active, in
        // her first place. Eve: Inactive on both — listed once, as Inactive.
        assert_eq!(
            seen,
            [(dee, "second", "Active"), (eve, "first", "Inactive")]
        );
    }
}
