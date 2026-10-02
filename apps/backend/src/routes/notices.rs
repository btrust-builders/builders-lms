use axum::{routing::get, Router};

use crate::handlers::notices::{create_notice, list_notices};
use crate::AppState;

/// Notices. Gated by `routes::admin_routes`.
pub fn notice_routes() -> Router<AppState> {
    Router::new().route("/notices", get(list_notices).post(create_notice))
}
