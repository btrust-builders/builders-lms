//! Submission reads over a set of cohorts.
//!
//! Written against a scope rather than a caller, as `analytics_figures` is:
//! the faculty Submissions routes (`handlers::faculty`) pass the caller's
//! cohorts, and every list here is narrowed to `enrolments.cohort_id =
//! ANY(cohorts)`. The one exception is `submission_detail`, which joins the
//! caller's Active `cohort_faculty` row itself, as the review's lock does, so
//! a submission outside their cohorts is a 404 like a missing one.
//!
//! Weeks are numbered by the `pathway_week_numbers` view, the one definition
//! of a week's ordinal.

use axum::http::StatusCode;
use uuid::Uuid;

use crate::handlers::curriculum::db_err;
use crate::handlers::learners::{roster_rows, Roster};
use crate::handlers::pagination::page_window;
use crate::models::cohort::COHORT_FACULTY_ACTIVE;
use crate::models::enrolment::ProfileCohortResponse;
use crate::models::submission::{
    week_scores, AssignmentScore, SubmissionAssignmentResponse, SubmissionCriterionResponse,
    SubmissionDetailResponse, SubmissionGroupResponse, SubmissionLearnerResponse,
    SubmissionLinkResponse, SubmissionMessageResponse, SubmissionPageLearnerResponse,
    SubmissionPageResponse, SubmissionRecentScoreResponse, SubmissionRow,
    SubmissionsCohortPendingResponse, SubmissionsOverviewResponse, MAX_CRITERION_SCORE,
    OVERVIEW_QUEUE_SIZE, STATUS_PENDING, SUBMISSIONS_PAGE_SIZE,
};
use crate::AppState;

/// The queue's optional filters; unset matches everything.
#[derive(Default)]
pub(crate) struct SubmissionFilters {
    pub status: Option<&'static str>,
    /// An escaped ILIKE pattern (`users::search_pattern`) over the learner's
    /// name and email and the assignment's title.
    pub pattern: Option<String>,
    pub enrolment: Option<Uuid>,
}

/// Queue rows. Pending first, then newest first — or, with `oldest_first`,
/// oldest first (the overview's queue, which asks for pending only).
async fn submission_rows(
    state: &AppState,
    cohorts: &[Uuid],
    filters: &SubmissionFilters,
    oldest_first: bool,
    limit: i64,
    offset: i64,
) -> Result<Vec<SubmissionRow>, StatusCode> {
    let rows = sqlx::query!(
        r#"SELECT s.id, u.name, u.email, COALESCE(u.country, '') AS "country_code!",
                  a.title AS assignment_title, w.number AS "week_number!",
                  a.submission_type, s.submitted_at, s.status
             FROM submissions s
             JOIN assignments a ON a.id = s.assignment_id
             JOIN pathway_week_numbers w ON w.id = a.week_id
             JOIN enrolments e ON e.id = s.enrolment_id
             JOIN users u ON u.id = e.user_id
            WHERE e.cohort_id = ANY($1)
              AND ($2::text IS NULL OR s.status = $2)
              AND ($3::uuid IS NULL OR s.enrolment_id = $3)
              AND ($4::text IS NULL OR u.name ILIKE $4 OR u.email ILIKE $4
                   OR a.title ILIKE $4)
         ORDER BY s.status <> $5,
                  CASE WHEN $6 THEN s.submitted_at END,
                  s.submitted_at DESC, s.id
            LIMIT $7 OFFSET $8"#,
        cohorts,
        filters.status,
        filters.enrolment,
        filters.pattern.as_deref(),
        STATUS_PENDING,
        oldest_first,
        limit,
        offset,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(rows
        .into_iter()
        .map(|row| SubmissionRow {
            id: row.id,
            learner: SubmissionLearnerResponse {
                name: row.name,
                email: row.email,
                country_code: row.country_code,
            },
            assignment_title: row.assignment_title,
            week_number: row.week_number,
            submission_type: row.submission_type,
            submitted_at: row.submitted_at,
            status: row.status,
        })
        .collect())
}

/// One page of the Submission Queue; `page` clamped by `page_window`. With
/// `filters.enrolment`, also that learner's name when they are in `cohorts` —
/// one outside them matches no rows and names no one.
pub(crate) async fn submission_page(
    state: &AppState,
    cohorts: &[Uuid],
    filters: &SubmissionFilters,
    page: Option<i64>,
) -> Result<SubmissionPageResponse, StatusCode> {
    // The same WHERE as `submission_rows`.
    let count = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM submissions s
             JOIN assignments a ON a.id = s.assignment_id
             JOIN enrolments e ON e.id = s.enrolment_id
             JOIN users u ON u.id = e.user_id
            WHERE e.cohort_id = ANY($1)
              AND ($2::text IS NULL OR s.status = $2)
              AND ($3::uuid IS NULL OR s.enrolment_id = $3)
              AND ($4::text IS NULL OR u.name ILIKE $4 OR u.email ILIKE $4
                   OR a.title ILIKE $4)"#,
        cohorts,
        filters.status,
        filters.enrolment,
        filters.pattern.as_deref(),
    )
    .fetch_one(&state.db);
    let learner = async {
        let Some(enrolment) = filters.enrolment else {
            return Ok(None);
        };
        sqlx::query_as!(
            SubmissionPageLearnerResponse,
            "SELECT e.id AS enrolment_id, u.name
               FROM enrolments e
               JOIN users u ON u.id = e.user_id
              WHERE e.id = $1 AND e.cohort_id = ANY($2)",
            enrolment,
            cohorts,
        )
        .fetch_optional(&state.db)
        .await
    };
    let (total, learner) = tokio::try_join!(count, learner).map_err(db_err)?;

    let (page, total_pages) = page_window(total, page, SUBMISSIONS_PAGE_SIZE);
    let rows = submission_rows(
        state,
        cohorts,
        filters,
        false,
        SUBMISSIONS_PAGE_SIZE,
        (page - 1) * SUBMISSIONS_PAGE_SIZE,
    )
    .await?;

    Ok(SubmissionPageResponse {
        rows,
        total: total as i32,
        total_pages: total_pages as i32,
        page: page as i32,
        learner,
    })
}

/// The four tiles and the oldest pending submissions. "This week" is the last
/// 7 days; the turnaround averages reviews of the last 30.
///
/// A `resubmit` row counts as awaiting the learner only until a later attempt
/// at the same assignment arrives — the earlier row keeps its status.
pub(crate) async fn submissions_overview(
    state: &AppState,
    cohorts: &[Uuid],
) -> Result<SubmissionsOverviewResponse, StatusCode> {
    let pending = SubmissionFilters {
        status: Some(STATUS_PENDING),
        ..Default::default()
    };
    let (figures, queue, by_cohort) = tokio::try_join!(
        async {
            sqlx::query!(
                r#"SELECT count(*) FILTER (WHERE s.status = $2) AS "pending!",
                          min(s.submitted_at) FILTER (WHERE s.status = $2) AS oldest_pending_at,
                          count(*) FILTER (WHERE s.reviewed_at >= NOW() - INTERVAL '7 days')
                              AS "reviewed!",
                          count(DISTINCT s.assignment_id)
                              FILTER (WHERE s.reviewed_at >= NOW() - INTERVAL '7 days')
                              AS "reviewed_assignments!",
                          count(*) FILTER (
                              WHERE s.status = 'resubmit'
                                AND NOT EXISTS (
                                    SELECT 1 FROM submissions later
                                     WHERE later.assignment_id = s.assignment_id
                                       AND later.enrolment_id = s.enrolment_id
                                       AND later.attempt > s.attempt)) AS "resubmit!",
                          round((avg(EXTRACT(EPOCH FROM s.reviewed_at - s.submitted_at) / 3600)
                              FILTER (WHERE s.reviewed_at >= NOW() - INTERVAL '30 days')
                          )::numeric, 1)::float8 AS average_turnaround_hours
                     FROM submissions s
                     JOIN enrolments e ON e.id = s.enrolment_id
                    WHERE e.cohort_id = ANY($1)"#,
                cohorts,
                STATUS_PENDING,
            )
            .fetch_one(&state.db)
            .await
            .map_err(db_err)
        },
        submission_rows(state, cohorts, &pending, true, OVERVIEW_QUEUE_SIZE, 0),
        async {
            // From `cohorts`, not `submissions`, so a cohort with nothing
            // pending still gets its zero.
            sqlx::query_as!(
                SubmissionsCohortPendingResponse,
                r#"SELECT c.slug AS cohort_slug, count(s.id)::int AS "pending_count!",
                          min(s.submitted_at) AS oldest_pending_at
                     FROM cohorts c
                     LEFT JOIN enrolments e ON e.cohort_id = c.id
                     LEFT JOIN submissions s ON s.enrolment_id = e.id AND s.status = $2
                    WHERE c.id = ANY($1)
                 GROUP BY c.id
                 ORDER BY c.start_date, c.slug"#,
                cohorts,
                STATUS_PENDING,
            )
            .fetch_all(&state.db)
            .await
            .map_err(db_err)
        },
    )?;

    Ok(SubmissionsOverviewResponse {
        pending_count: figures.pending as i32,
        oldest_pending_at: figures.oldest_pending_at,
        reviewed_this_week: figures.reviewed as i32,
        reviewed_assignments_this_week: figures.reviewed_assignments as i32,
        resubmit_count: figures.resubmit as i32,
        average_turnaround_hours: figures.average_turnaround_hours,
        queue,
        by_cohort,
    })
}

/// One submission for the Review Submission page, or 404 — also when it is in
/// a cohort `faculty` has no Active assignment to (the rule `my_cohorts`
/// writes). The scoped read first, then five independent reads.
pub(crate) async fn submission_detail(
    state: &AppState,
    id: Uuid,
    faculty: Uuid,
) -> Result<SubmissionDetailResponse, StatusCode> {
    let row = sqlx::query!(
        r#"SELECT s.enrolment_id, s.attempt, s.body, s.submitted_at, s.status,
                  s.reviewed_at,
                  CASE WHEN s.reviewed_at IS NOT NULL THEN COALESCE(r.name, '') END
                      AS reviewer_name,
                  a.id AS assignment_id, a.title, a.prompt, a.submission_type,
                  a.max_attempts, c.start_date + a.due_offset_days AS "due_on!",
                  w.number AS "week_number!",
                  e.cohort_id AS "cohort_id!", c.slug AS cohort_slug,
                  c.title AS cohort_title, p.title AS pathway_title,
                  g.slug AS "group_slug?", g.name AS "group_name?"
             FROM submissions s
             JOIN assignments a ON a.id = s.assignment_id
             JOIN pathway_week_numbers w ON w.id = a.week_id
             JOIN enrolments e ON e.id = s.enrolment_id
             JOIN cohort_faculty f
               ON f.cohort_id = e.cohort_id AND f.user_id = $2 AND f.status = $3
             JOIN cohorts c ON c.id = e.cohort_id
             JOIN pathways p ON p.slug = e.pathway_slug
             LEFT JOIN cohort_groups g ON g.id = e.group_id
             LEFT JOIN users r ON r.id = s.reviewed_by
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
    let enrolment = [row.enrolment_id];
    let (learner, criteria, links, messages, recent_scores) = tokio::try_join!(
        async {
            roster_rows(state, Roster::Cohorts(&cohort), Some(&enrolment), None, 0)
                .await?
                .into_iter()
                .next()
                .ok_or(StatusCode::NOT_FOUND)
        },
        criteria_with_scores(state, row.assignment_id, id),
        submission_links(state, id),
        submission_messages(state, id),
        recent_scores(state, row.enrolment_id),
    )?;

    let homegroup = match (row.group_slug, row.group_name) {
        (Some(slug), Some(name)) => Some(SubmissionGroupResponse { slug, name }),
        _ => None,
    };

    Ok(SubmissionDetailResponse {
        id,
        learner,
        cohort: ProfileCohortResponse {
            slug: row.cohort_slug,
            title: row.cohort_title,
        },
        pathway_title: row.pathway_title,
        homegroup,
        assignment: SubmissionAssignmentResponse {
            id: row.assignment_id,
            title: row.title,
            prompt: row.prompt,
            submission_type: row.submission_type,
            week_number: row.week_number,
            due_on: row.due_on,
            max_attempts: row.max_attempts,
        },
        attempt: row.attempt,
        status: row.status,
        body: row.body,
        submitted_at: row.submitted_at,
        links,
        criteria,
        messages,
        reviewer_name: row.reviewer_name,
        reviewed_at: row.reviewed_at,
        recent_scores,
    })
}

/// The assignment's rubric in order, with this submission's scores.
async fn criteria_with_scores(
    state: &AppState,
    assignment: Uuid,
    submission: Uuid,
) -> Result<Vec<SubmissionCriterionResponse>, StatusCode> {
    sqlx::query_as!(
        SubmissionCriterionResponse,
        r#"SELECT c.id, c.label, sc.score AS "score?"
             FROM assignment_criteria c
             LEFT JOIN submission_scores sc
               ON sc.criterion_id = c.id AND sc.submission_id = $2
            WHERE c.assignment_id = $1
         ORDER BY c.position"#,
        assignment,
        submission,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

async fn submission_links(
    state: &AppState,
    submission: Uuid,
) -> Result<Vec<SubmissionLinkResponse>, StatusCode> {
    sqlx::query_as!(
        SubmissionLinkResponse,
        "SELECT label, url FROM submission_links WHERE submission_id = $1 ORDER BY position",
        submission,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// The thread, oldest first, each signed by its author.
async fn submission_messages(
    state: &AppState,
    submission: Uuid,
) -> Result<Vec<SubmissionMessageResponse>, StatusCode> {
    sqlx::query_as!(
        SubmissionMessageResponse,
        r#"SELECT m.id, COALESCE(u.name, '') AS "author_name!", m.author_role, m.body,
                  m.created_at
             FROM submission_messages m
             LEFT JOIN users u ON u.id = m.author_id
            WHERE m.submission_id = $1
         ORDER BY m.created_at, m.id"#,
        submission,
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)
}

/// Recent Scores: the rubric total of the latest attempt at each assignment
/// this enrolment has submitted — `None` until every criterion is scored —
/// folded into one entry per week by `week_scores`.
async fn recent_scores(
    state: &AppState,
    enrolment: Uuid,
) -> Result<Vec<SubmissionRecentScoreResponse>, StatusCode> {
    let assignments = sqlx::query_as!(
        AssignmentScore,
        r#"WITH latest AS (
               SELECT DISTINCT ON (assignment_id) id, assignment_id
                 FROM submissions
                WHERE enrolment_id = $1
             ORDER BY assignment_id, attempt DESC)
           SELECT w.number AS "week_number!", a.title,
                  CASE WHEN count(c.id) > 0 AND count(sc.score) = count(c.id)
                       THEN sum(sc.score)::int END AS total,
                  (count(c.id) * $2::int)::int AS "max!"
             FROM latest l
             JOIN assignments a ON a.id = l.assignment_id
             JOIN pathway_week_numbers w ON w.id = a.week_id
             LEFT JOIN assignment_criteria c ON c.assignment_id = a.id
             LEFT JOIN submission_scores sc
               ON sc.submission_id = l.id AND sc.criterion_id = c.id
         GROUP BY a.id, w.number
         ORDER BY w.number, a.due_offset_days, a.title, a.id"#,
        enrolment,
        i32::from(MAX_CRITERION_SCORE),
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;
    Ok(week_scores(assignments))
}
