use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    Json,
};
use serde::Deserialize;
use uuid::Uuid;

use crate::middleware::auth::AdminUser;
use crate::models::enrolment::{
    DeleteEnrolmentsRequest, LearnerPageResponse, LearnerResponse, UpdateEnrolmentRequest,
    LEARNERS_PAGE_SIZE, LEARNER_STATUSES,
};
use crate::handlers::pagination::page_window;
use crate::AppState;

/// `?page=`, optional.
///
/// `deny_unknown_fields` so a misrouted call fails loudly. The CSV export once
/// sent `?ids=` here instead of to `/learners/export`; this route ignored the
/// field and answered with page 1, so "export these 3" downloaded the first 10
/// with a 200. A 400 would have caught it the first time it ran.
#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct LearnerQuery {
    #[serde(default)]
    pub page: Option<i64>,
}

/// `?ids=` — a comma-separated selection, for the CSV export.
#[derive(Debug, Deserialize)]
pub struct ExportQuery {
    #[serde(default)]
    pub ids: Option<String>,
}

/// A page of a pathway's roster.
///
/// The server clamps `page` and echoes the effective value, because the
/// frontend cannot: clamping needs the total and the total needs the fetch.
/// `?page=999` renders page 1 rather than an empty table, which is what
/// `asPage` already does for the fixture-backed screens.
pub async fn list_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<LearnerQuery>,
) -> Result<Json<LearnerPageResponse>, StatusCode> {
    let total = sqlx::query_scalar!(
        r#"SELECT count(*) AS "count!"
             FROM enrolments
            WHERE pathway_slug = $1"#,
        &slug,
    )
    .fetch_one(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?;

    let (page, total_pages) = page_window(total, query.page, LEARNERS_PAGE_SIZE);

    let rows = sqlx::query_as!(
        LearnerResponse,
        r#"SELECT e.id, e.user_id, u.name, u.email,
                  COALESCE(u.country, '')        AS "country_code!",
                  COALESCE(u.github_handle, '')  AS "github_handle!",
                  COALESCE(u.discord_handle, '') AS "discord_handle!",
                  e.enrolled_on, e.progress, e.homegroup, e.status, e.mode
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
            WHERE e.pathway_slug = $1
         ORDER BY e.enrolled_on DESC, e.id
            LIMIT $2 OFFSET $3"#,
        &slug,
        LEARNERS_PAGE_SIZE,
        (page - 1) * LEARNERS_PAGE_SIZE,
    )
    .fetch_all(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?;

    Ok(Json(LearnerPageResponse {
        rows,
        total: total as i32,
        total_pages: total_pages as i32,
        page: page as i32,
    }))
}

/// The rows behind a CSV export — unpaged, on purpose.
///
/// Its own endpoint rather than an `?ids=` mode on the paged one. Folding it
/// in meant the export still carried `LIMIT 10`, so selecting fifteen
/// learners and exporting produced a ten-row file with nothing to say it had
/// been truncated.
pub async fn export_learners(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Query(query): Query<ExportQuery>,
) -> Result<Json<Vec<LearnerResponse>>, StatusCode> {
    let ids: Vec<Uuid> = match query.ids.as_deref() {
        None | Some("") => return Ok(Json(Vec::new())),
        Some(raw) => raw
            .split(',')
            .map(|id| Uuid::parse_str(id.trim()))
            .collect::<Result<_, _>>()
            .map_err(|_| StatusCode::BAD_REQUEST)?,
    };

    let rows = sqlx::query_as!(
        LearnerResponse,
        r#"SELECT e.id, e.user_id, u.name, u.email,
                  COALESCE(u.country, '')        AS "country_code!",
                  COALESCE(u.github_handle, '')  AS "github_handle!",
                  COALESCE(u.discord_handle, '') AS "discord_handle!",
                  e.enrolled_on, e.progress, e.homegroup, e.status, e.mode
             FROM enrolments e
             JOIN users u ON u.id = e.user_id
            WHERE e.pathway_slug = $1 AND e.id = ANY($2)
         ORDER BY e.enrolled_on DESC, e.id"#,
        &slug,
        &ids as &[Uuid]
    )
    .fetch_all(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?;

    Ok(Json(rows))
}

pub async fn update_enrolment(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, enrolment_id)): Path<(String, Uuid)>,
    Json(req): Json<UpdateEnrolmentRequest>,
) -> Result<Json<LearnerResponse>, StatusCode> {
    if !LEARNER_STATUSES.contains(&req.status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let row = sqlx::query!(
        // `completed_at` moves WITH `status`, in one statement, because
        // `enrolments_completed_at_valid` makes the half-state illegal — and
        // because that is the whole reason the column exists rather than
        // deriving the figure from `updated_at`.
        //
        // Re-completing keeps the ORIGINAL instant via COALESCE: setting a
        // completed learner to completed again is a no-op, not a new
        // graduation, and overwriting would quietly move them into this
        // quarter's count.
        r#"UPDATE enrolments e
              SET status = $3,
                  completed_at = CASE
                      WHEN $3 = 'completed' THEN COALESCE(e.completed_at, NOW())
                      ELSE NULL
                  END,
                  updated_at = NOW()
             FROM users u
            WHERE e.id = $2 AND e.pathway_slug = $1 AND u.id = e.user_id
        RETURNING e.id, e.user_id, e.progress, e.homegroup, e.status, e.mode,
                  e.enrolled_on, u.name, u.email,
                  COALESCE(u.country, '')        AS "country_code!",
                  COALESCE(u.github_handle, '')  AS "github_handle!",
                  COALESCE(u.discord_handle, '') AS "discord_handle!""#,
        &slug,
        enrolment_id,
        &req.status
    )
    .fetch_optional(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    Ok(Json(LearnerResponse {
        id: row.id,
        user_id: row.user_id,
        name: row.name,
        email: row.email,
        country_code: row.country_code,
        github_handle: row.github_handle,
        discord_handle: row.discord_handle,
        enrolled_on: row.enrolled_on,
        progress: row.progress,
        homegroup: row.homegroup,
        status: row.status,
        mode: row.mode,
    }))
}

/// Remove a learner FROM THIS PATHWAY.
///
/// Deletes the enrolment, never the account — the `users` row survives, along
/// with every other pathway that person is on. The menu item said "Delete
/// user", which against a real table would have meant something very
/// different; it now reads "Remove from pathway".
pub async fn delete_enrolment(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path((slug, enrolment_id)): Path<(String, Uuid)>,
) -> Result<StatusCode, StatusCode> {
    let deleted = sqlx::query!(
        "DELETE FROM enrolments WHERE id = $1 AND pathway_slug = $2",
        enrolment_id,
        &slug
    )
    .execute(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?;

    if deleted.rows_affected() == 0 {
        return Err(StatusCode::NOT_FOUND);
    }

    Ok(StatusCode::NO_CONTENT)
}

/// Bulk remove. The slug is in the WHERE, so an id belonging to another
/// pathway is a no-op rather than a cross-pathway delete.
pub async fn delete_enrolments(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<DeleteEnrolmentsRequest>,
) -> Result<StatusCode, StatusCode> {
    if req.ids.is_empty() {
        return Err(StatusCode::BAD_REQUEST);
    }

    sqlx::query!(
        "DELETE FROM enrolments WHERE pathway_slug = $1 AND id = ANY($2)",
        &slug,
        &req.ids as &[Uuid]
    )
    .execute(&state.db)
    .await
    .map_err(crate::handlers::curriculum::db_err)?;

    Ok(StatusCode::NO_CONTENT)
}
