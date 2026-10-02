use axum::{
    routing::{delete, get, post},
    Router,
};

use crate::handlers::cohorts::{
    create_cohort, export_cohort_learners, get_cohort, list_cohort_learners, list_cohorts,
    list_faculty, remove_cohort_faculty, remove_cohort_learners, update_cohort,
};
use crate::AppState;

/// Cohorts, their rosters and faculty. Gated by `routes::admin_routes`.
///
/// Suspending a cohort learner is the pathway roster's
/// `PATCH /pathways/{slug}/enrolments/{id}`: it is the same enrolment, and
/// that handler already keeps `completed_at` in step with `status`.
pub fn cohort_routes() -> Router<AppState> {
    Router::new()
        .route("/cohorts", get(list_cohorts).post(create_cohort))
        .route("/cohorts/{slug}", get(get_cohort).patch(update_cohort))
        .route("/cohorts/{slug}/learners", get(list_cohort_learners))
        .route(
            "/cohorts/{slug}/learners/export",
            get(export_cohort_learners),
        )
        .route(
            "/cohorts/{slug}/learners/remove",
            post(remove_cohort_learners),
        )
        .route(
            "/cohorts/{slug}/faculty/{id}",
            delete(remove_cohort_faculty),
        )
        .route("/faculty", get(list_faculty))
}
