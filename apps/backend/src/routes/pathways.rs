use axum::{
    extract::DefaultBodyLimit,
    routing::{delete, get, patch, post, put},
    Router,
};

use crate::handlers::curriculum::{
    create_lecture, create_week, delete_lecture, delete_week, duplicate_lecture, duplicate_week,
    get_curriculum, get_lecture, replace_blocks,
};
use crate::handlers::learners::{
    delete_enrolment, delete_enrolments, export_learners, list_learners, update_enrolment,
};
use crate::handlers::overview::{create_external_link, get_overview};
use crate::handlers::pathway_covers::put_pathway_cover;
use crate::handlers::pathways::{create_pathway, get_pathway, list_pathways, update_pathway};
use crate::models::pathway::MAX_COVER_BYTES;
use crate::AppState;

/// Everything hangs off `/pathways/`. Ungated on its own: the admin gate is
/// applied once, over every admin router, by `routes::admin_routes`.
///
/// Nested rather than flat `/weeks/{id}`: the frontend always has the slug —
/// it is the route param — and a flat route would make "does this week belong
/// to the pathway the caller is looking at" a second lookup. Nested, a
/// mismatched pair simply finds nothing, which is a 404, which is also the
/// correct answer.
pub fn pathway_routes() -> Router<AppState> {
    Router::new()
        .route("/pathways", get(list_pathways).post(create_pathway))
        .route("/pathways/{slug}", get(get_pathway).patch(update_pathway))
        // The limit on this route alone, and stated rather than left to axum's
        // default: it is the upload rule, and 413 is the answer past it.
        .route(
            "/pathways/{slug}/cover",
            put(put_pathway_cover).layer(DefaultBodyLimit::max(MAX_COVER_BYTES)),
        )
        .route("/pathways/{slug}/curriculum", get(get_curriculum))
        .route("/pathways/{slug}/overview", get(get_overview))
        .route(
            "/pathways/{slug}/external-links",
            post(create_external_link),
        )
        .route("/pathways/{slug}/weeks", post(create_week))
        .route("/pathways/{slug}/weeks/{week_id}", delete(delete_week))
        .route(
            "/pathways/{slug}/weeks/{week_id}/duplicate",
            post(duplicate_week),
        )
        .route(
            "/pathways/{slug}/weeks/{week_id}/lectures",
            post(create_lecture),
        )
        .route(
            "/pathways/{slug}/lectures/{lecture_id}",
            get(get_lecture).delete(delete_lecture),
        )
        .route(
            "/pathways/{slug}/lectures/{lecture_id}/duplicate",
            post(duplicate_lecture),
        )
        .route(
            "/pathways/{slug}/lectures/{lecture_id}/blocks",
            put(replace_blocks),
        )
        .route("/pathways/{slug}/learners", get(list_learners))
        .route("/pathways/{slug}/learners/export", get(export_learners))
        .route(
            "/pathways/{slug}/enrolments/{enrolment_id}",
            patch(update_enrolment).delete(delete_enrolment),
        )
        .route(
            "/pathways/{slug}/enrolments/bulk-delete",
            post(delete_enrolments),
        )
}
