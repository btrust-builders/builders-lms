use axum::{routing::get, Router};

use crate::handlers::faculty::{
    event_calendar, get_event, get_my_cohort, list_my_cohort_groups, list_my_cohort_learners,
    list_my_cohorts, list_my_students, list_notices,
};
use crate::AppState;

/// The faculty member's own cohorts, and every notice and event — all
/// read-only. Gated by `routes::faculty_routes`.
///
/// Everything sits under `/faculty/…` because the admin router already owns
/// `/cohorts/…`, `/notices`, `/events/…` and `GET /faculty` (the Create Cohort
/// picker): axum panics at boot on a duplicate method and path, so the two
/// role sections cannot share a URL. `/faculty/events/calendar` beside
/// `/faculty/events/{id}` is the admin router's literal-before-capture shape.
pub fn faculty_routes() -> Router<AppState> {
    Router::new()
        .route("/faculty/cohorts", get(list_my_cohorts))
        .route("/faculty/cohorts/{slug}", get(get_my_cohort))
        .route(
            "/faculty/cohorts/{slug}/learners",
            get(list_my_cohort_learners),
        )
        .route("/faculty/cohorts/{slug}/groups", get(list_my_cohort_groups))
        .route("/faculty/students", get(list_my_students))
        .route("/faculty/notices", get(list_notices))
        .route("/faculty/events/calendar", get(event_calendar))
        .route("/faculty/events/{id}", get(get_event))
}
