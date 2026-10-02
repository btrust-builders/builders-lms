use axum::{
    routing::{get, put},
    Router,
};

use crate::handlers::integrations::{
    connect_integration, disconnect_integration, list_integrations,
};
use crate::AppState;

/// Integrations. Gated by `routes::admin_routes`. PUT connects and DELETE
/// disconnects: the connection is the resource, and both are idempotent in
/// intent (a repeat answers 409 rather than doing it twice).
pub fn integration_routes() -> Router<AppState> {
    Router::new()
        .route("/integrations", get(list_integrations))
        .route(
            "/integrations/{provider}",
            put(connect_integration).delete(disconnect_integration),
        )
}
