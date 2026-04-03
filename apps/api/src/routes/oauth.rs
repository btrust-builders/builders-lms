use axum::{routing::get, Router};

use crate::handlers::oauth::{oauth_authorize, oauth_callback};
use crate::AppState;

pub fn oauth_routes() -> Router<AppState> {
    Router::new()
        .route("/auth/oauth/{provider}", get(oauth_authorize))
        .route("/auth/oauth/{provider}/callback", get(oauth_callback))
}
