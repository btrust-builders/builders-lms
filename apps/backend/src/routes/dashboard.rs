use axum::{routing::get, Router};

use crate::handlers::dashboard::dashboard;
use crate::AppState;

/// The admin dashboard's figures. Gated by `routes::admin_routes`.
pub fn dashboard_routes() -> Router<AppState> {
    Router::new().route("/dashboard", get(dashboard))
}
