use axum::{middleware, Router};

use crate::middleware::auth::{require_admin, require_faculty};
use crate::AppState;

pub mod analytics;
pub mod auth;
pub mod catalogue;
pub mod cohorts;
pub mod dashboard;
pub mod events;
pub mod faculty;
pub mod groups;
pub mod integrations;
pub mod notices;
pub mod pathways;
pub mod users;

/// Every admin route, behind one `require_admin`.
///
/// The gate is applied HERE, once, as the function's final expression, and
/// the admin modules themselves carry no layer. Two holes that closes:
///
/// - A new admin router is one `.merge` line in this, the one visibly admin
///   place — not a router that must remember its own layer.
/// - `route_layer` only wraps routes declared BEFORE it, so a gate at the foot
///   of a long route chain silently skips whatever is appended below it.
///   With no layer line in the sub-routers, there is no wrong side to land on.
///
/// `route_layer`, not `layer`, so an unmatched path is still a 404. A handler
/// that takes `AdminUser` and ends up mounted elsewhere fails closed with a
/// 500 — see `AdminUser`.
pub fn admin_routes(state: AppState) -> Router<AppState> {
    let admin = Router::new()
        .merge(analytics::analytics_routes())
        .merge(cohorts::cohort_routes())
        .merge(dashboard::dashboard_routes())
        .merge(events::event_routes())
        .merge(groups::group_routes())
        .merge(integrations::integration_routes())
        .merge(notices::notice_routes())
        .merge(pathways::pathway_routes())
        .merge(users::user_routes());

    admin.route_layer(middleware::from_fn_with_state(state, require_admin))
}

/// Every faculty route, behind one `require_faculty` — the same shape as
/// `admin_routes`, for the same two reasons.
pub fn faculty_routes(state: AppState) -> Router<AppState> {
    faculty::faculty_routes().route_layer(middleware::from_fn_with_state(state, require_faculty))
}
