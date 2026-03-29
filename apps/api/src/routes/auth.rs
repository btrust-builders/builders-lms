use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::auth::{login, logout, me, signup};
use crate::AppState;

pub fn auth_routes() -> Router<AppState> {
    Router::new()
        .route("/auth/signup", post(signup))
        .route("/auth/login", post(login))
        .route("/auth/me", get(me))
        .route("/auth/logout", post(logout))
}
