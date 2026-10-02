use axum::{routing::get, Router};

use crate::handlers::catalogue::list_pathway_options;
use crate::AppState;

/// Public catalogue reads — mounted in `main` beside `auth_routes`, OUTSIDE
/// `admin_routes`, because onboarding needs them before anyone signs in.
pub fn catalogue_routes() -> Router<AppState> {
    Router::new().route("/catalogue/pathways", get(list_pathway_options))
}
