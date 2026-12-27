use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::faculty::{
    event_calendar, flag_my_student, get_event, get_my_analytics, get_my_cohort,
    get_my_cohort_attendance, get_my_cohort_scheduling, get_my_cohort_sessions, get_my_group,
    get_my_pathway, get_my_pathway_curriculum, get_my_pathway_overview, get_my_session,
    get_my_sessions_overview, get_my_student, get_my_submission, get_my_submissions_overview,
    list_my_cohort_groups, list_my_cohort_learners, list_my_cohorts, list_my_group_members,
    list_my_groups, list_my_past_sessions, list_my_pathways, list_my_students, list_my_submissions,
    list_notices, mark_my_session_attendance, review_my_submission, schedule_my_session,
};
use crate::AppState;

/// The faculty member's own cohorts, learners, homegroups, analytics,
/// submissions, live sessions and pathways (those their cohorts run), and every
/// notice and event — read-only, except flagging one of their learners at-risk,
/// reviewing a submission and marking a session's attendance. Gated by
/// `routes::faculty_routes`.
///
/// Everything sits under `/faculty/…` because the admin router already owns
/// `/cohorts/…`, `/groups/…`, `/pathways/…`, `/analytics/…`, `/notices`,
/// `/events/…` and `GET /faculty` (the Create Cohort picker): axum panics at
/// boot on a duplicate method and path, so the two role sections cannot share
/// a URL. `/faculty/events/calendar` beside `/faculty/events/{id}`, and the
/// `…/overview` beside `…/{id}` pairs under `/faculty/submissions` and
/// `/faculty/sessions`, are the admin router's literal-before-capture shape.
pub fn faculty_routes() -> Router<AppState> {
    Router::new()
        .route("/faculty/cohorts", get(list_my_cohorts))
        .route("/faculty/cohorts/{slug}", get(get_my_cohort))
        .route(
            "/faculty/cohorts/{slug}/learners",
            get(list_my_cohort_learners),
        )
        .route("/faculty/cohorts/{slug}/groups", get(list_my_cohort_groups))
        .route(
            "/faculty/cohorts/{slug}/attendance",
            get(get_my_cohort_attendance),
        )
        .route(
            "/faculty/cohorts/{slug}/sessions",
            get(get_my_cohort_sessions),
        )
        .route(
            "/faculty/cohorts/{slug}/scheduling",
            get(get_my_cohort_scheduling),
        )
        .route("/faculty/pathways", get(list_my_pathways))
        .route("/faculty/pathways/{slug}", get(get_my_pathway))
        .route(
            "/faculty/pathways/{slug}/overview",
            get(get_my_pathway_overview),
        )
        .route(
            "/faculty/pathways/{slug}/curriculum",
            get(get_my_pathway_curriculum),
        )
        .route("/faculty/groups", get(list_my_groups))
        .route("/faculty/groups/{slug}", get(get_my_group))
        .route("/faculty/groups/{slug}/members", get(list_my_group_members))
        .route("/faculty/students", get(list_my_students))
        .route("/faculty/students/{id}", get(get_my_student))
        .route("/faculty/students/{id}/flag", post(flag_my_student))
        .route("/faculty/analytics/overview", get(get_my_analytics))
        .route("/faculty/submissions", get(list_my_submissions))
        .route(
            "/faculty/submissions/overview",
            get(get_my_submissions_overview),
        )
        .route("/faculty/submissions/{id}", get(get_my_submission))
        .route(
            "/faculty/submissions/{id}/review",
            post(review_my_submission),
        )
        .route(
            "/faculty/sessions",
            get(list_my_past_sessions).post(schedule_my_session),
        )
        .route("/faculty/sessions/overview", get(get_my_sessions_overview))
        .route("/faculty/sessions/{id}", get(get_my_session))
        .route(
            "/faculty/sessions/{id}/attendance",
            post(mark_my_session_attendance),
        )
        .route("/faculty/notices", get(list_notices))
        .route("/faculty/events/calendar", get(event_calendar))
        .route("/faculty/events/{id}", get(get_event))
}
