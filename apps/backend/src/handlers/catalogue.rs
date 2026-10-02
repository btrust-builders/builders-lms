use axum::{extract::State, http::StatusCode, Json};

use crate::handlers::curriculum::db_err;
use crate::models::pathway::{PathwayOptionResponse, STATUS_PUBLISHED};
use crate::AppState;

/// The published pathways, for the onboarding picker.
///
/// PUBLIC — no token — because onboarding runs before an account exists.
/// That is why it is its own route rather than `GET /pathways`, which is
/// admin-only and returns every row with every field. This returns exactly
/// what a stranger may see: the slug and title of what is published.
pub async fn list_pathway_options(
    State(state): State<AppState>,
) -> Result<Json<Vec<PathwayOptionResponse>>, StatusCode> {
    sqlx::query_as!(
        PathwayOptionResponse,
        "SELECT slug, title FROM pathways WHERE status = $1 ORDER BY title, slug",
        STATUS_PUBLISHED,
    )
    .fetch_all(&state.db)
    .await
    .map(Json)
    .map_err(db_err)
}
