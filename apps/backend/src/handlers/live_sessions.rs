//! Live session reads over a set of cohorts.
//!
//! Written against a scope rather than a caller, as `submissions` is: the
//! faculty routes (`handlers::faculty`) pass the caller's cohorts, and every
//! list here is narrowed to `live_sessions.cohort_id = ANY(cohorts)`. The one
//! exception is `session_detail`, which joins the caller's Active
//! `cohort_faculty` row itself, as the attendance write's lock does, so a
//! session outside their cohorts is a 404 like a missing one.
//!
//! Instants, weeks and status come from the `live_session_times` view, their
//! one definition. A session's audience is its cohort's enrolments: a register
//! mark by a learner who has since left the cohort is not counted.

use axum::http::StatusCode;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::handlers::pagination::page_window;
use crate::models::cohort::COHORT_FACULTY_ACTIVE;
use crate::models::enrolment::{percent, ProfileCohortResponse};
use crate::models::live_session::{
    week_percent, AgendaItemResponse, AttendanceRowResponse, AttendanceWeekResponse,
    BreakoutResponse, ChecklistItemResponse, LatestAttendanceResponse, LiveSessionDetailResponse,
    LiveSessionPageResponse, LiveSessionRow, LiveSessionsOverviewResponse, PastSessionRow,
    RecordingResponse, SessionResourceResponse, ATTENDANCE_PRESENT, PAST_SESSIONS_PAGE_SIZE,
    PHASE_BEFORE, STATUS_ENDED, STATUS_UPCOMING, UPCOMING_LIMIT,
};
use crate::AppState;

/// Sessions in `cohorts`: those not yet ended, soonest first, or — with
/// `ended` — those that have, newest first. Each with its register's present
/// count (`None` with no mark) and its recording.
async fn session_rows(
    state: &AppState,
    cohorts: &[Uuid],
    ended: bool,
    limit: i64,
    offset: i64,
) -> Result<Vec<PastSessionRow>, StatusCode> {
    let rows = sqlx::query!(
        r#"SELECT s.id, s.title, c.slug AS cohort_slug, c.title AS cohort_title,
                  s.held_on, s.starts_at, s.ends_at, s.timezone,
                  t.start_instant AS "start_instant!", t.end_instant AS "end_instant!",
                  t.week AS "week!", t.status AS "status!", s.location,
                  s.recording_url, s.recording_published,
                  r.expected AS "expected!",
                  CASE WHEN m.marks > 0 THEN m.present END AS present
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
             JOIN cohorts c ON c.id = s.cohort_id
            CROSS JOIN LATERAL (
                  SELECT count(*)::int AS expected
                    FROM enrolments WHERE cohort_id = s.cohort_id) r
            CROSS JOIN LATERAL (
                  SELECT count(*) AS marks,
                         (count(*) FILTER (WHERE a.status = $3))::int AS present
                    FROM live_session_attendance a
                    JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = s.cohort_id
                   WHERE a.session_id = s.id) m
            WHERE s.cohort_id = ANY($1)
              AND (t.status = $4) = $2
         ORDER BY CASE WHEN $2 THEN t.start_instant END DESC,
                  t.start_instant, s.id
            LIMIT $5 OFFSET $6"#,
        cohorts,
        ended,
        ATTENDANCE_PRESENT,
        STATUS_ENDED,
        limit,
        offset,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(rows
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
                week: row.week,
                status: row.status,
                location: row.location,
                expected: row.expected,
            },
            present: row.present,
            recording: row.recording_url.map(|url| RecordingResponse {
                url,
                published: row.recording_published,
            }),
        })
        .collect())
}

/// One page of Past Sessions; `page` clamped by `page_window`.
pub(crate) async fn past_session_page(
    state: &AppState,
    cohorts: &[Uuid],
    page: Option<i64>,
) -> Result<LiveSessionPageResponse, StatusCode> {
    // The same WHERE as `session_rows` with `ended`.
    let total = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
            WHERE s.cohort_id = ANY($1) AND t.status = $2"#,
        cohorts,
        STATUS_ENDED,
    )
    .fetch_one(&state.db)
    .await
    .map_err(db_err)?;

    let (page, total_pages) = page_window(total, page, PAST_SESSIONS_PAGE_SIZE);
    let rows = session_rows(
        state,
        cohorts,
        true,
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
/// several are in scope and none has a session.
async fn chart_cohort(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<Option<(Uuid, ProfileCohortResponse)>, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT c.id, c.slug, c.title,
                  EXISTS (SELECT 1 FROM live_sessions s WHERE s.cohort_id = c.id)
                      AS "has_sessions!"
             FROM cohorts c
            WHERE c.id = ANY($1)
         ORDER BY (SELECT max(t.start_instant)
                     FROM live_session_times t
                    WHERE t.cohort_id = c.id
                      AND EXISTS (SELECT 1 FROM live_session_attendance a
                                   WHERE a.session_id = t.id)) DESC NULLS LAST,
                  (SELECT max(t.start_instant)
                     FROM live_session_times t
                    WHERE t.cohort_id = c.id) DESC NULLS LAST,
                  c.start_date, c.slug
            LIMIT 1"#,
        cohorts,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;
    Ok(row
        .filter(|row| cohorts.len() == 1 || row.has_sessions)
        .map(|row| {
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
/// begun, over every place in its sessions with a register (`week_percent`).
async fn attendance_weeks(
    state: &AppState,
    cohort: Uuid,
) -> Result<Vec<AttendanceWeekResponse>, StatusCode> {
    let rows = sqlx::query!(
        r#"SELECT t.week AS "week!",
                  COALESCE(sum(m.present), 0)::bigint AS "present!",
                  count(*) FILTER (WHERE m.marks > 0) AS "logged!",
                  (SELECT count(*) FROM enrolments WHERE cohort_id = $1) AS "roster!"
             FROM live_session_times t
            CROSS JOIN LATERAL (
                  SELECT count(*) AS marks, count(*) FILTER (WHERE a.status = $2) AS present
                    FROM live_session_attendance a
                    JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = t.cohort_id
                   WHERE a.session_id = t.id) m
            WHERE t.cohort_id = $1 AND t.status <> $3
         GROUP BY t.week
         ORDER BY t.week"#,
        cohort,
        ATTENDANCE_PRESENT,
        STATUS_UPCOMING,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(rows
        .into_iter()
        .map(|row| AttendanceWeekResponse {
            week: row.week,
            percent: week_percent(row.present, row.logged, row.roster),
        })
        .collect())
}

/// The cohort's most recent session with a register.
async fn latest_attendance(
    state: &AppState,
    cohort: Uuid,
) -> Result<Option<LatestAttendanceResponse>, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT s.id, s.title, t.week AS "week!", m.present AS "present!",
                  (SELECT count(*) FROM enrolments WHERE cohort_id = $1) AS "expected!"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
            CROSS JOIN LATERAL (
                  SELECT count(*) AS marks, count(*) FILTER (WHERE a.status = $2) AS present
                    FROM live_session_attendance a
                    JOIN enrolments e ON e.id = a.enrolment_id AND e.cohort_id = s.cohort_id
                   WHERE a.session_id = s.id) m
            WHERE s.cohort_id = $1 AND m.marks > 0
         ORDER BY t.start_instant DESC, s.id
            LIMIT 1"#,
        cohort,
        ATTENDANCE_PRESENT,
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?;
    Ok(row.map(|row| LatestAttendanceResponse {
        session_id: row.id,
        title: row.title,
        week: row.week,
        present: row.present as i32,
        expected: row.expected as i32,
        percent: percent(row.present, row.expected),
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
        "SELECT i.phase, i.label, i.done_at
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

/// The index's figures over `cohorts` — the cohort tab passes one.
pub(crate) async fn sessions_overview(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<LiveSessionsOverviewResponse, StatusCode> {
    let (upcoming, upcoming_total, chart, next_checklist) = tokio::try_join!(
        session_rows(state, cohorts, false, UPCOMING_LIMIT, 0),
        async {
            // The same WHERE as `session_rows` without `ended`.
            sqlx::query_scalar!(
                r#"SELECT count(*)::int AS "count!"
                     FROM live_sessions s
                     JOIN live_session_times t ON t.id = s.id
                    WHERE s.cohort_id = ANY($1) AND t.status <> $2"#,
                cohorts,
                STATUS_ENDED,
            )
            .fetch_one(&state.db)
            .await
            .map_err(db_err)
        },
        chart_cohort(state, cohorts),
        next_checklist(state, cohorts),
    )?;

    let (chart_cohort, weeks, latest) = match chart {
        Some((id, cohort)) => {
            let (weeks, latest) =
                tokio::try_join!(attendance_weeks(state, id), latest_attendance(state, id))?;
            (Some(cohort), weeks, latest)
        }
        None => (None, Vec::new(), None),
    };

    Ok(LiveSessionsOverviewResponse {
        upcoming: upcoming.into_iter().map(|row| row.session).collect(),
        upcoming_total,
        chart_cohort,
        weeks,
        latest,
        next_checklist,
    })
}

/// One session for the Live Session Details page, or 404 — also when it is in
/// a cohort `faculty` has no Active assignment to (the rule `my_cohorts`
/// writes). The scoped read first, then five independent reads.
pub(crate) async fn session_detail(
    state: &AppState,
    id: Uuid,
    faculty: Uuid,
) -> Result<LiveSessionDetailResponse, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT s.id, s.title, s.cohort_id, c.slug AS cohort_slug, c.title AS cohort_title,
                  s.held_on, s.starts_at, s.ends_at, s.timezone,
                  t.start_instant AS "start_instant!", t.end_instant AS "end_instant!",
                  t.week AS "week!", t.status AS "status!", s.location, s.description,
                  s.capacity, s.recording_url, s.recording_published,
                  u.name AS "created_by?",
                  (SELECT count(*)::int FROM enrolments WHERE cohort_id = s.cohort_id)
                      AS "expected!"
             FROM live_sessions s
             JOIN live_session_times t ON t.id = s.id
             JOIN cohorts c ON c.id = s.cohort_id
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

    let (agenda, checklist, resources, breakouts, attendance) = tokio::try_join!(
        session_agenda(state, id),
        session_checklist(state, id),
        session_resources(state, id),
        session_breakouts(state, id, row.cohort_id),
        session_register(state, id, row.cohort_id, row.start_instant),
    )?;
    let present = attendance
        .iter()
        .filter(|learner| learner.status.as_deref() == Some(ATTENDANCE_PRESENT))
        .count() as i32;

    Ok(LiveSessionDetailResponse {
        can_mark: row.status != STATUS_UPCOMING,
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
            week: row.week,
            status: row.status,
            location: row.location,
            expected: row.expected,
        },
        description: row.description,
        capacity: row.capacity,
        created_by: row.created_by,
        recording: row.recording_url.map(|url| RecordingResponse {
            url,
            published: row.recording_published,
        }),
        agenda,
        checklist,
        resources,
        breakouts,
        attendance,
        present,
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

/// Both phases, `before` first.
async fn session_checklist(
    state: &AppState,
    session: Uuid,
) -> Result<Vec<ChecklistItemResponse>, StatusCode> {
    sqlx::query_as!(
        ChecklistItemResponse,
        "SELECT phase, label, done_at FROM live_session_checklist_items
          WHERE session_id = $1 ORDER BY phase <> $2, position",
        session,
        PHASE_BEFORE,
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

/// The breakout groups in order. One built on a homegroup lists the
/// homegroup's members in this cohort.
async fn session_breakouts(
    state: &AppState,
    session: Uuid,
    cohort: Uuid,
) -> Result<Vec<BreakoutResponse>, StatusCode> {
    sqlx::query_as!(
        BreakoutResponse,
        r#"SELECT b.id, b.name, g.slug AS "group_slug?", u.name AS "facilitator?",
                  COALESCE((SELECT array_agg(mu.name ORDER BY mu.name, e.id)
                              FROM enrolments e
                              JOIN users mu ON mu.id = e.user_id
                             WHERE e.group_id = b.cohort_group_id AND e.cohort_id = $2),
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

/// The register: every learner in the cohort, alphabetical, with their RSVP,
/// this session's mark, and their present marks over the cohort's sessions
/// with a register that started no later than this one.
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
                  AND EXISTS (SELECT 1
                                FROM live_session_attendance a
                                JOIN enrolments e
                                  ON e.id = a.enrolment_id AND e.cohort_id = t.cohort_id
                               WHERE a.session_id = t.id))
           SELECT e.id AS enrolment_id, u.name, g.name AS "group_name?",
                  r.response AS "rsvp?", a.status AS "status?",
                  (SELECT count(*)::int
                     FROM live_session_attendance x
                     JOIN logged l ON l.id = x.session_id
                    WHERE x.enrolment_id = e.id AND x.status = $4) AS "attended!",
                  (SELECT count(*)::int FROM logged) AS "logged!"
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
             LEFT JOIN cohort_groups g ON g.id = e.group_id
             LEFT JOIN live_session_rsvps r ON r.session_id = $1 AND r.enrolment_id = e.id
             LEFT JOIN live_session_attendance a
               ON a.session_id = $1 AND a.enrolment_id = e.id
            WHERE e.cohort_id = $2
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
