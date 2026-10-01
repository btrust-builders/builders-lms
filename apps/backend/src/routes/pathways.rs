use axum::{
    routing::{get, post},
    Router,
};

use crate::handlers::pathways::{create_pathway, list_pathways};
use crate::AppState;

pub fn pathway_routes() -> Router<AppState> {
    Router::new()
        .route("/pathways", get(list_pathways))
        .route("/pathways", post(create_pathway))
}
