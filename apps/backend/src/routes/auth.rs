use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::auth::{
    forgot_password, login, logout, me, reset_password, signup, verify_reset_code,
};
use crate::AppState;

pub fn auth_routes() -> Router<AppState> {
    Router::new()
        .route("/auth/signup", post(signup))
        .route("/auth/login", post(login))
        .route("/auth/me", get(me))
        .route("/auth/logout", post(logout))
        .route("/auth/forgot-password", post(forgot_password))
        .route("/auth/forgot-password/verify", post(verify_reset_code))
        .route("/auth/reset-password", post(reset_password))
}
