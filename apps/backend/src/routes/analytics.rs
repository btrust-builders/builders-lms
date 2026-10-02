use axum::{routing::get, Router};

use crate::handlers::analytics::{analytics_overview, mode_analytics};
use crate::AppState;

/// Program analytics. Gated by `routes::admin_routes`.
pub fn analytics_routes() -> Router<AppState> {
    Router::new()
        .route("/analytics/overview", get(analytics_overview))
        .route("/analytics/learners", get(mode_analytics))
}
