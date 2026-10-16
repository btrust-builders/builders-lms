use axum::{routing::get, Router};

use crate::handlers::catalogue::list_pathway_options;
use crate::handlers::pathway_covers::get_pathway_cover;
use crate::AppState;

/// Public catalogue reads — mounted in `main` beside `auth_routes`, OUTSIDE
/// `admin_routes`, because onboarding needs them before anyone signs in, and
/// the Next.js server fetches pathway covers without a login.
pub fn catalogue_routes() -> Router<AppState> {
    Router::new()
        .route("/catalogue/pathways", get(list_pathway_options))
        .route("/catalogue/pathways/{slug}/cover", get(get_pathway_cover))
}
