//! Live session reads over a set of cohorts.
//!
//! Written against a scope rather than a caller, as `submissions` is: the
//! faculty routes (`handlers::faculty`) pass the caller's cohorts, and every
//! list here is narrowed to `live_sessions.cohort_id = ANY(cohorts)`. The one
//! exception is `session_detail`, which joins the caller's Active
//! `cohort_faculty` row itself, as the attendance write's lock does, so a
//! session outside their cohorts is a 404 like a missing one.
//!
//! Three views hold the definitions: `live_session_times` (instants, week,
//! status), `live_session_audience` (a session's learners — all of its cohort
//! or the ones chosen) and `live_session_registers` (expected and present over
//! that audience, and `marks`, every mark the session holds). "A register was
//! taken" is any mark at all, so where that is all a read needs it asks
//! `live_session_attendance` directly rather than paying for the register.

use axum::http::StatusCode;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::handlers::groups::group_rows;
use crate::handlers::pagination::page_window;
use crate::models::cohort::COHORT_FACULTY_ACTIVE;
use crate::models::enrolment::{percent, ProfileCohortResponse};
use crate::models::live_session::{
    week_percent, AgendaItemResponse, AttendanceRowResponse, AttendanceWeekResponse,
    BreakoutResponse, ChecklistItemResponse, LatestAttendanceResponse, LiveSessionDetailResponse,
    LiveSessionPageResponse, LiveSessionRow, LiveSessionsOverviewResponse, PastSessionRow,
    RecordingResponse, SessionResourceResponse, UpcomingSessionsResponse, ATTENDANCE_PRESENT,
    PAST_SESSIONS_PAGE_SIZE, PHASE_AFTER, PHASE_BEFORE, STATUS_ENDED, STATUS_UPCOMING,
    UPCOMING_LIMIT,
};
use crate::AppState;

/// Which sessions `session_rows` reads — bound as typed parameters, so a
/// variant cannot be misread by the query.
#[derive(Clone, Copy)]
enum Which {
    /// Not yet ended, soonest first — a session under way leads.
    NotEnded,
    /// Ended, newest first.
    Ended,
    /// One session, for its details page.
    One(Uuid),
}

impl Which {
    /// `(ended, one)`: `ended` filters and orders by status; `one` picks a
    /// session whatever its status.
    fn params(self) -> (Option<bool>, Option<Uuid>) {
        match self {
            Which::NotEnded => (Some(false), None),
            Which::Ended => (Some(true), None),
            Which::One(id) => (None, Some(id)),
        }
    }
}

/// Sessions in `cohorts`, each with its register's present count (`None` with
/// no mark) and its recording, and the total `which` matches before the
/// limit. THE one mapping into `LiveSessionRow`: the lists and the details
/// page all read through here.
async fn session_rows(
    state: &AppState,
    cohorts: &[Uuid],
    which: Which,
    limit: i64,
    offset: i64,
) -> Result<(Vec<PastSessionRow>, i64), StatusCode> {
    let (ended, one) = which.params();
    let rows = sqlx::query!(
        r#"SELECT s.id, s.title, c.slug AS cohort_slug, c.title AS cohort_title,
                  s.held_on, s.starts_at, s.ends_at, s.timezone,
                  t.start_instant AS "start_instant!", t.end_instant AS "end_instant!",
                  t.status AS "status!", s.location,
                  s.recording_url, s.recording_published,
                  r.expected AS "expected!", r.marks AS "marks!", r.present AS "present!",
                  count(*) OVER () AS "total!"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
             JOIN live_session_registers r ON r.session_id = s.id
             JOIN cohorts c ON c.id = s.cohort_id
            WHERE s.cohort_id = ANY($1)
              AND ($2::bool IS NULL OR (t.status = $4) = $2)
              AND ($3::uuid IS NULL OR s.id = $3)
         ORDER BY CASE WHEN $2 THEN t.start_instant END DESC,
                  t.start_instant, s.id
            LIMIT $5 OFFSET $6"#,
        cohorts,
        ended,
        one,
        STATUS_ENDED,
        limit,
        offset,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    let total = rows.first().map_or(0, |row| row.total);
    let rows = rows
        .into_iter()
        .map(|row| PastSessionRow {
            session: LiveSessionRow {
                id: row.id,
                title: row.title,
                cohort: ProfileCohortResponse {
                    slug: row.cohort_slug,
                    title: row.cohort_title,
                },
                date: row.held_on,
                start_time: row.starts_at,
                end_time: row.ends_at,
                timezone: row.timezone,
                starts_at: row.start_instant,
                ends_at: row.end_instant,
                status: row.status,
                location: row.location,
                expected: row.expected,
            },
            present: (row.marks > 0).then_some(row.present),
            recording: row.recording_url.map(|url| RecordingResponse {
                url,
                published: row.recording_published,
            }),
        })
        .collect();
    Ok((rows, total))
}

/// One page of Past Sessions; `page` clamped by `page_window`, which needs the
/// total before the offset — hence the count first.
pub(crate) async fn past_session_page(
    state: &AppState,
    cohorts: &[Uuid],
    page: Option<i64>,
) -> Result<LiveSessionPageResponse, StatusCode> {
    let total = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM live_session_times t
            WHERE t.cohort_id = ANY($1) AND t.status = $2"#,
        cohorts,
        STATUS_ENDED,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    let (page, total_pages) = page_window(total, page, PAST_SESSIONS_PAGE_SIZE);
    let (rows, _) = session_rows(
        state,
        cohorts,
        Which::Ended,
        PAST_SESSIONS_PAGE_SIZE,
        (page - 1) * PAST_SESSIONS_PAGE_SIZE,
    )
    .await?;

    Ok(LiveSessionPageResponse {
        rows,
        total: total as i32,
        total_pages: total_pages as i32,
        page: page as i32,
    })
}

/// The cohort the chart describes: the only one in scope, else the one with
/// the latest register, else the one with the latest session. `None` when
/// several are in scope and none has a session. One grouped pass over the
/// sessions in scope.
async fn chart_cohort(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<Option<(Uuid, ProfileCohortResponse)>, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT c.id, c.slug, c.title
             FROM cohorts c
             LEFT JOIN (
                  SELECT t.cohort_id,
                         max(t.start_instant) FILTER (
                             WHERE EXISTS (SELECT 1 FROM live_session_attendance a
                                            WHERE a.session_id = t.id)) AS logged_at,
                         max(t.start_instant) AS latest_at
                    FROM live_session_times t
                   WHERE t.cohort_id = ANY($1)
                GROUP BY t.cohort_id) x ON x.cohort_id = c.id
            WHERE c.id = ANY($1)
              AND (cardinality($1) = 1 OR x.cohort_id IS NOT NULL)
         ORDER BY x.logged_at DESC NULLS LAST, x.latest_at DESC NULLS LAST,
                  c.start_date, c.slug
            LIMIT 1"#,
        cohorts,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;
    Ok(row.map(|row| {
        (
            row.id,
            ProfileCohortResponse {
                slug: row.slug,
                title: row.title,
            },
        )
    }))
}

/// Attendance by Week: each of the cohort's weeks with a session that has
/// begun, over every place in its sessions with a register (`week_percent`) —
/// each session's places being its audience, which may be part of the cohort.
async fn attendance_weeks(
    state: &AppState,
    cohort: Uuid,
) -> Result<Vec<AttendanceWeekResponse>, StatusCode> {
    let rows = sqlx::query!(
        r#"SELECT t.week AS "week!",
                  COALESCE(sum(r.present) FILTER (WHERE r.marks > 0), 0)::bigint AS "present!",
                  COALESCE(sum(r.expected) FILTER (WHERE r.marks > 0), 0)::bigint AS "places!"
             FROM live_session_times t
             JOIN live_session_registers r ON r.session_id = t.id
            WHERE t.cohort_id = $1 AND t.status <> $2
         GROUP BY t.week
         ORDER BY t.week"#,
        cohort,
        STATUS_UPCOMING,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(rows
        .into_iter()
        .map(|row| AttendanceWeekResponse {
            week: row.week,
            percent: week_percent(row.present, row.places),
        })
        .collect())
}

/// The cohort's most recent session with a register — its Attendance tile.
pub(crate) async fn latest_attendance(
    state: &AppState,
    cohort: Uuid,
) -> Result<Option<LatestAttendanceResponse>, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT l.week AS "week!", r.present AS "present!", r.expected AS "expected!"
             FROM (SELECT t.id, t.week
                     FROM live_session_times t
                    WHERE t.cohort_id = $1
                      AND EXISTS (SELECT 1 FROM live_session_attendance a
                                   WHERE a.session_id = t.id)
                 ORDER BY t.start_instant DESC, t.id
                    LIMIT 1) l
             JOIN live_session_registers r ON r.session_id = l.id"#,
        cohort,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;
    Ok(row.map(|row| LatestAttendanceResponse {
        week: row.week,
        percent: percent(row.present.into(), row.expected.into()),
    }))
}

/// "Before the next session": the `before` items of the soonest session in
/// `cohorts` that has not started.
async fn next_checklist(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<Vec<ChecklistItemResponse>, StatusCode> {
    sqlx::query_as!(
        ChecklistItemResponse,
        "SELECT i.label, i.done_at
           FROM live_session_checklist_items i
          WHERE i.phase = $2
            AND i.session_id = (SELECT t.id
                                  FROM live_session_times t
                                 WHERE t.cohort_id = ANY($1) AND t.status = $3
                              ORDER BY t.start_instant, t.id
                                 LIMIT 1)
       ORDER BY i.position",
        cohorts,
        PHASE_BEFORE,
        STATUS_UPCOMING,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// The next sessions in `cohorts` not yet ended, and how many there are.
pub(crate) async fn upcoming_sessions(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<UpcomingSessionsResponse, StatusCode> {
    let (rows, total) = session_rows(state, cohorts, Which::NotEnded, UPCOMING_LIMIT, 0).await?;
    Ok(UpcomingSessionsResponse {
        sessions: rows.into_iter().map(|row| row.session).collect(),
        total: total as i32,
    })
}

/// The index's figures over `cohorts`. The chart cohort's weeks and
/// homegroups follow it, in a second round.
pub(crate) async fn sessions_overview(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<LiveSessionsOverviewResponse, StatusCode> {
    let (upcoming, chart, next_checklist) = tokio::try_join!(
        upcoming_sessions(state, cohorts),
        chart_cohort(state, cohorts),
        next_checklist(state, cohorts),
    )?;

    let (chart_cohort, weeks, groups) = match chart {
        Some((id, cohort)) => {
            let scope = [id];
            let (weeks, groups) = tokio::try_join!(
                attendance_weeks(state, id),
                group_rows(state, None, Some(&scope)),
            )?;
            (Some(cohort), weeks, groups)
        }
        None => (None, Vec::new(), Vec::new()),
    };

    Ok(LiveSessionsOverviewResponse {
        upcoming,
        chart_cohort,
        weeks,
        groups,
        next_checklist,
    })
}

/// One session for the Live Session Details page, or 404 — also when it is in
/// a cohort `faculty` has no Active assignment to (the rule `my_cohorts`
/// writes). The scoped read first, then six independent reads.
pub(crate) async fn session_detail(
    state: &AppState,
    id: Uuid,
    faculty: Uuid,
) -> Result<LiveSessionDetailResponse, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT s.cohort_id, t.start_instant AS "start_instant!", s.capacity,
                  u.name AS "created_by?"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
             JOIN cohort_faculty f
               ON f.cohort_id = s.cohort_id AND f.user_id = $2 AND f.status = $3
             LEFT JOIN users u ON u.id = s.created_by
            WHERE s.id = $1"#,
        id,
        faculty,
        COHORT_FACULTY_ACTIVE,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    let cohort = [row.cohort_id];
    let (listed, agenda, checklist, resources, breakouts, attendance) = tokio::try_join!(
        async {
            let (rows, _) = session_rows(state, &cohort, Which::One(id), 1, 0).await?;
            rows.into_iter().next().ok_or(StatusCode::NOT_FOUND)
        },
        session_agenda(state, id),
        session_checklist(state, id, PHASE_AFTER),
        session_resources(state, id),
        session_breakouts(state, id, row.cohort_id),
        session_register(state, id, row.cohort_id, row.start_instant),
    )?;

    Ok(LiveSessionDetailResponse {
        can_mark: listed.session.status != STATUS_UPCOMING,
        session: listed.session,
        capacity: row.capacity,
        created_by: row.created_by,
        recording: listed.recording,
        agenda,
        checklist,
        resources,
        breakouts,
        attendance,
    })
}

async fn session_agenda(
    state: &AppState,
    session: Uuid,
) -> Result<Vec<AgendaItemResponse>, StatusCode> {
    sqlx::query_as!(
        AgendaItemResponse,
        "SELECT title, minutes FROM live_session_agenda_items
          WHERE session_id = $1 ORDER BY position",
        session,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// One phase of the session's checklist, in order.
async fn session_checklist(
    state: &AppState,
    session: Uuid,
    phase: &str,
) -> Result<Vec<ChecklistItemResponse>, StatusCode> {
    sqlx::query_as!(
        ChecklistItemResponse,
        "SELECT label, done_at FROM live_session_checklist_items
          WHERE session_id = $1 AND phase = $2 ORDER BY position",
        session,
        phase,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

async fn session_resources(
    state: &AppState,
    session: Uuid,
) -> Result<Vec<SessionResourceResponse>, StatusCode> {
    sqlx::query_as!(
        SessionResourceResponse,
        "SELECT title, url FROM live_session_resources
          WHERE session_id = $1 ORDER BY position",
        session,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// The breakout groups in order, each with its members still in this cohort
/// (`live_session_breakout_members` — the wizard's and the seed's alike).
async fn session_breakouts(
    state: &AppState,
    session: Uuid,
    cohort: Uuid,
) -> Result<Vec<BreakoutResponse>, StatusCode> {
    sqlx::query_as!(
        BreakoutResponse,
        r#"SELECT b.id, b.name, g.slug AS "group_slug?", u.name AS "facilitator?",
                  COALESCE((SELECT array_agg(mu.name ORDER BY mu.name, e.id)
                              FROM live_session_breakout_members m
                              JOIN enrolments e ON e.id = m.enrolment_id AND e.cohort_id = $2
                              JOIN users mu ON mu.id = e.user_id
                             WHERE m.breakout_id = b.id),
                           '{}') AS "members!"
             FROM live_session_breakouts b
             LEFT JOIN cohort_groups g ON g.id = b.cohort_group_id
             LEFT JOIN users u ON u.id = b.facilitator_id
            WHERE b.session_id = $1
         ORDER BY b.position"#,
        session,
        cohort,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// The register: the session's audience (`live_session_audience`),
/// alphabetical, with their RSVP, this session's mark, and — over the cohort's
/// sessions with a register that started no later than this one and that
/// were for them — how many they attended of how many.
async fn session_register(
    state: &AppState,
    session: Uuid,
    cohort: Uuid,
    starts: chrono::DateTime<chrono::Utc>,
) -> Result<Vec<AttendanceRowResponse>, StatusCode> {
    sqlx::query_as!(
        AttendanceRowResponse,
        r#"WITH logged AS (
               SELECT t.id
                 FROM live_session_times t
                WHERE t.cohort_id = $2 AND t.start_instant <= $3
                  AND EXISTS (SELECT 1 FROM live_session_attendance a
                               WHERE a.session_id = t.id)),
           tally AS (
               SELECT au.enrolment_id,
                      count(*)::int AS logged,
                      (count(*) FILTER (WHERE x.status = $4))::int AS attended
                 FROM logged l
                 JOIN live_session_audience au ON au.session_id = l.id
                 LEFT JOIN live_session_attendance x
                   ON x.session_id = l.id AND x.enrolment_id = au.enrolment_id
             GROUP BY au.enrolment_id)
           SELECT e.id AS enrolment_id, u.name, g.name AS "group_name?",
                  r.response AS "rsvp?", a.status AS "status?",
                  COALESCE(n.attended, 0) AS "attended!",
                  COALESCE(n.logged, 0) AS "logged!"
             FROM live_session_audience au
             JOIN enrolments e ON e.id = au.enrolment_id
             JOIN users u ON u.id = e.user_id
             LEFT JOIN cohort_groups g ON g.id = e.group_id
             LEFT JOIN live_session_rsvps r ON r.session_id = $1 AND r.enrolment_id = e.id
             LEFT JOIN live_session_attendance a
               ON a.session_id = $1 AND a.enrolment_id = e.id
             LEFT JOIN tally n ON n.enrolment_id = e.id
            WHERE au.session_id = $1
         ORDER BY u.name, e.id"#,
        session,
        cohort,
        starts,
        ATTENDANCE_PRESENT,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}
