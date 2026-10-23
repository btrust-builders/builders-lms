use axum::{
    extract::{Path, State},
    http::StatusCode,
    Json,
};

use crate::handlers::curriculum::db_err;
use crate::middleware::auth::AdminUser;
use crate::models::enrolment::{percent, DROPOUT_RISK_STATUSES};
use crate::models::overview::{MAX_OBJECTIVES, OBJECTIVE_MAX_LENGTH};
use crate::models::pathway::{
    CreatePathwayRequest, ModeStatsResponse, PathwayDetailResponse, PathwayResponse,
    UpdatePathwayRequest, DESCRIPTION_MAX_LENGTH, ENGAGEMENT_MODES, MAX_DURATION_WEEKS,
    MIN_DURATION_WEEKS, MODE_LIVE_COHORT, MODE_SELF_PACED, PATHWAY_LEVELS, PATHWAY_STATUSES,
    RESERVED_SLUGS, STATUS_DRAFT, TITLE_MAX_LENGTH,
};
use crate::services::slug::{candidates, slugify};
use crate::AppState;

/// The Academy Pathways grid.
///
/// Newest first, which is where a wizard-created pathway went when the list was
/// a fixture — `addPathway` `unshift`ed. The seeder writes the six fixture rows
/// with descending `created_at` so this reproduces the design's order, and
/// `slug` is a tiebreaker so the ordering is total rather than
/// implementation-defined if two rows ever share a timestamp.
///
/// No pagination and no filters: the index page takes no search params, and
/// Search and Filter are drawn disabled.
pub async fn list_pathways(
    State(state): State<AppState>,
    _admin: AdminUser,
) -> Result<Json<Vec<PathwayResponse>>, StatusCode> {
    let pathways = sqlx::query_as!(
        PathwayResponse,
        r#"SELECT slug, title, description, level, status,
                  duration_weeks AS weeks, modes, cover_url
             FROM pathways
         ORDER BY created_at DESC, slug ASC"#
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    Ok(Json(pathways))
}

/// One pathway, for the detail header.
///
/// The learner counts come from `enrolments` rather than a stat column: the
/// fixture's 625 / 385 / 240 were literals with no rows behind them, and the
/// roster they sat above had seven.
pub async fn get_pathway(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
) -> Result<Json<PathwayDetailResponse>, StatusCode> {
    pathway_detail(&state, &slug).await.map(Json)
}

/// The detail header's pathway and figures — the admin route above and the
/// faculty one, which narrows to its own pathways before calling. 404 for an
/// unknown slug.
pub(crate) async fn pathway_detail(
    state: &AppState,
    slug: &str,
) -> Result<PathwayDetailResponse, StatusCode> {
    let pathway = sqlx::query_as!(
        PathwayResponse,
        r#"SELECT slug, title, description, level, status,
                  duration_weeks AS weeks, modes, cover_url
             FROM pathways WHERE slug = $1"#,
        slug
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    // ONE grouped pass: the header's counts are sums of the per-mode rows, so
    // a second query over the same enrolments would be the same scan twice.
    // `date_trunc('quarter')` because the tile says "this quarter", and
    // `percentile_cont(0.5)` because it says "(median)".
    let rows = sqlx::query!(
        r#"SELECT mode,
                  count(*) AS "total!",
                  count(*) FILTER (WHERE status = 'completed') AS "completed!",
                  count(*) FILTER (WHERE status = ANY($2)) AS "dropout_risk!",
                  count(*) FILTER (
                      WHERE completed_at >= date_trunc('quarter', NOW())
                  ) AS "graduated!",
                  percentile_cont(0.5) WITHIN GROUP (
                      ORDER BY EXTRACT(EPOCH FROM (completed_at - enrolled_on))
                  ) FILTER (WHERE completed_at IS NOT NULL) AS median_seconds
             FROM enrolments
            WHERE pathway_slug = $1
         GROUP BY mode"#,
        slug,
        &DROPOUT_RISK_STATUSES as &[&str],
    )
    .fetch_all(&state.db)
    .await
    .map_err(db_err)?;

    const SECONDS_PER_DAY: f64 = 86_400.0;

    let total: i64 = rows.iter().map(|row| row.total).sum();
    let completed: i64 = rows.iter().map(|row| row.completed).sum();
    let total_in = |mode: &str| {
        rows.iter()
            .find(|row| row.mode == mode)
            .map_or(0, |row| row.total as i32)
    };

    // One entry per mode the pathway OFFERS, zero-filled here rather than by
    // every client: `GROUP BY` yields no row for a mode nobody is in, and
    // "what does an empty mode mean" is the API's answer to give. No
    // completions means a `null` median, not 0 days.
    let stats_by_mode = pathway
        .modes
        .iter()
        .map(|mode| {
            let row = rows.iter().find(|row| &row.mode == mode);
            let learners = row.map_or(0, |row| row.total);
            let completed = row.map_or(0, |row| row.completed);
            ModeStatsResponse {
                mode: mode.clone(),
                learners: learners as i32,
                completed: completed as i32,
                completion_rate: percent(completed, learners),
                dropout_risk: row.map_or(0, |row| row.dropout_risk as i32),
                avg_completion_days: row
                    .and_then(|row| row.median_seconds)
                    .map(|seconds| (seconds / SECONDS_PER_DAY).round() as i32),
                graduated: row.map_or(0, |row| row.graduated as i32),
            }
        })
        .collect();

    Ok(PathwayDetailResponse {
        total_learners: total as i32,
        live_cohort_learners: total_in(MODE_LIVE_COHORT),
        self_paced_learners: total_in(MODE_SELF_PACED),
        // `percent` is shared with the cohort detail, so a cohort and a
        // pathway mean the same thing by "completion rate".
        completion_rate: percent(completed, total),
        stats_by_mode,
        pathway,
    })
}

/// Create a pathway from the wizard.
///
/// Always `Draft` and always a NULL cover: the wizard's button says "Create
/// Pathway", not "Publish", and nothing uploads artwork yet.
pub async fn create_pathway(
    State(state): State<AppState>,
    _admin: AdminUser,
    Json(req): Json<CreatePathwayRequest>,
) -> Result<Json<PathwayResponse>, StatusCode> {
    let title = req.title.trim().to_string();
    let description = req.description.unwrap_or_default().trim().to_string();

    // Rebuilt in ENGAGEMENT_MODES order rather than taken as sent: the
    // `pathways_modes_valid` CHECK is `<@`, which accepts
    // {self-paced,live-cohort} and {live-cohort,live-cohort} alike — the same
    // hole `users_roles_valid` has. Canonicalising here means two pathways
    // offering the same modes store the same array.
    let modes: Vec<String> = ENGAGEMENT_MODES
        .iter()
        .filter(|mode| req.modes.iter().any(|m| m == *mode))
        .map(|mode| mode.to_string())
        .collect();

    // Blanks dropped before the bounds are checked, matching
    // `createPathwaySchema`: the wizard always renders at least one objective
    // row, so an untouched form sends one empty string.
    let objectives: Vec<String> = req
        .objectives
        .iter()
        .map(|o| o.trim().to_string())
        .filter(|o| !o.is_empty())
        .collect();

    if objectives.len() > MAX_OBJECTIVES
        || objectives.iter().any(|o| o.len() > OBJECTIVE_MAX_LENGTH)
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    if title.is_empty()
        || title.len() > TITLE_MAX_LENGTH
        || description.len() > DESCRIPTION_MAX_LENGTH
        || !PATHWAY_LEVELS.contains(&req.level.as_str())
        || !(MIN_DURATION_WEEKS..=MAX_DURATION_WEEKS).contains(&req.duration_weeks)
        || req.modes.is_empty()
        || req
            .modes
            .iter()
            .any(|mode| !ENGAGEMENT_MODES.contains(&mode.as_str()))
    {
        return Err(StatusCode::BAD_REQUEST);
    }

    let base = slugify(&title, "pathway");

    for slug in candidates(&base, &RESERVED_SLUGS) {
        // `ON CONFLICT DO NOTHING` rather than sniffing SQLSTATE 23505 the way
        // signup does: here a collision is the expected path, not a client
        // error, and `fetch_optional` returning `None` is the retry signal.
        let inserted = sqlx::query_as!(
            PathwayResponse,
            r#"INSERT INTO pathways (slug, title, description, level, status,
                                     duration_weeks, modes, objectives)
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               ON CONFLICT (slug) DO NOTHING
                 RETURNING slug, title, description, level, status,
                           duration_weeks AS weeks, modes, cover_url"#,
            &slug,
            &title,
            &description,
            &req.level,
            STATUS_DRAFT,
            req.duration_weeks,
            &modes as &[String],
            &objectives as &[String]
        )
        .fetch_optional(&state.db)
        .await
        .map_err(db_err)?;

        if let Some(pathway) = inserted {
            tracing::info!(slug = %pathway.slug, "pathway created");
            return Ok(Json(pathway));
        }
    }

    // Ten titles slugifying to the same base. The caller's move is a different
    // title, which is what 409 says and what the wizard renders.
    tracing::warn!(base = %base, "create pathway rejected: no free slug");
    Err(StatusCode::CONFLICT)
}

/// Publish, unpublish or archive a pathway.
///
/// One endpoint for both publish controls — the header's Published/Unpublished
/// toggle and the kebab's "Instant publish" — rather than a dedicated
/// `/publish`, because they are the same write in two directions and a
/// one-way endpoint would leave the toggle with nothing to call on the way
/// back. "Unpublished" is the design's word for `Draft`; there is no fourth
/// status.
///
/// Both controls read their current state from `GET /pathways/{slug}`, so the
/// response is the updated row and not 204 — the toggle has to settle on what
/// the database kept, not on what it hoped for.
///
/// Status is validated here as well as by `pathways_status_valid`, so a typo
/// is a 400 naming the problem rather than a 23514 surfaced as a 500.
pub async fn update_pathway(
    State(state): State<AppState>,
    _admin: AdminUser,
    Path(slug): Path<String>,
    Json(req): Json<UpdatePathwayRequest>,
) -> Result<Json<PathwayResponse>, StatusCode> {
    // A PATCH with no fields set is a request to change nothing. Rejected
    // rather than treated as a no-op read: it is always a caller bug, and
    // answering 200 would hide it.
    let status = req.status.ok_or(StatusCode::BAD_REQUEST)?;
    if !PATHWAY_STATUSES.contains(&status.as_str()) {
        return Err(StatusCode::BAD_REQUEST);
    }

    let updated = sqlx::query_as!(
        PathwayResponse,
        r#"UPDATE pathways SET status = $2, updated_at = NOW()
            WHERE slug = $1
        RETURNING slug, title, description, level, status,
                  duration_weeks AS weeks, modes, cover_url"#,
        &slug,
        &status
    )
    .fetch_optional(&state.db)
    .await
    .map_err(db_err)?
    .ok_or(StatusCode::NOT_FOUND)?;

    tracing::info!(slug = %updated.slug, status = %updated.status, "pathway status updated");
    Ok(Json(updated))
}
