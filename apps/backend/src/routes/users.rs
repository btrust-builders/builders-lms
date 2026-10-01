use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::users::{invite_users, list_users};
use crate::AppState;

/// The admin user directory. Every handler takes `AdminUser`.
pub fn user_routes() -> Router<AppState> {
    Router::new()
        .route("/users", get(list_users))
        .route("/users/invites", post(invite_users))
}
