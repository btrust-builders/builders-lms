use axum::{extract::State, http::StatusCode, Json};

use crate::middleware::auth::AdminUser;
use crate::models::pathway::{
    candidate_slug, slugify, CreatePathwayRequest, PathwayResponse, DESCRIPTION_MAX_LENGTH,
    ENGAGEMENT_MODES, MAX_DURATION_WEEKS, MIN_DURATION_WEEKS, PATHWAY_LEVELS, RESERVED_SLUGS,
    SLUG_MAX_ATTEMPTS, STATUS_DRAFT, TITLE_MAX_LENGTH,
};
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
    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

    Ok(Json(pathways))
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

    let base = slugify(&title);

    for suffix in 0..SLUG_MAX_ATTEMPTS {
        let slug = candidate_slug(&base, suffix);
        if RESERVED_SLUGS.contains(&slug.as_str()) {
            continue;
        }

        // `ON CONFLICT DO NOTHING` rather than sniffing SQLSTATE 23505 the way
        // signup does: here a collision is the expected path, not a client
        // error, and `fetch_optional` returning `None` is the retry signal.
        let inserted = sqlx::query_as!(
            PathwayResponse,
            r#"INSERT INTO pathways (slug, title, description, level, status,
                                     duration_weeks, modes)
                    VALUES ($1, $2, $3, $4, $5, $6, $7)
               ON CONFLICT (slug) DO NOTHING
                 RETURNING slug, title, description, level, status,
                           duration_weeks AS weeks, modes, cover_url"#,
            &slug,
            &title,
            &description,
            &req.level,
            STATUS_DRAFT,
            req.duration_weeks,
            &modes as &[String]
        )
        .fetch_optional(&state.db)
        .await
        .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?;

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
