use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::groups::{
    auto_generate_groups, create_group, delete_group, get_group, list_cohort_learner_options,
    list_group_members, list_groups, remove_group_members,
};
use crate::AppState;

/// Cohort groups. Gated by `routes::admin_routes`.
///
/// Suspending a member is the pathway roster's enrolment PATCH, as it is for
/// a cohort learner: the same enrolment, the same handler.
pub fn group_routes() -> Router<AppState> {
    Router::new()
        .route("/groups", get(list_groups).post(create_group))
        .route("/groups/auto-generate", post(auto_generate_groups))
        .route("/groups/{slug}", get(get_group).delete(delete_group))
        .route("/groups/{slug}/members", get(list_group_members))
        .route("/groups/{slug}/members/remove", post(remove_group_members))
        .route(
            "/cohorts/{slug}/learner-options",
            get(list_cohort_learner_options),
        )
}
