use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::events::{create_event, event_calendar, get_event};
use crate::AppState;

/// Calendar events. Gated by `routes::admin_routes`.
///
/// `/events/calendar` is declared as a literal segment beside `/events/{id}`;
/// axum's router prefers the static match, and `{id}` is a Uuid besides.
pub fn event_routes() -> Router<AppState> {
    Router::new()
        .route("/events", post(create_event))
        .route("/events/calendar", get(event_calendar))
        .route("/events/{id}", get(get_event))
}
