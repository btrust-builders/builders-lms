use axum::{routing::get, Json, Router};
use serde::Serialize;
use tower_http::cors::CorsLayer;
use tracing_subscriber::EnvFilter;

mod config;
use config::Config;

#[derive(Serialize)]
struct HealthResponse {
    status: String,
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok".to_string(),
    })
}

#[tokio::main]
async fn main() {
    let cfg = Config::from_env();

    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::new(&cfg.rust_log))
        .init();

    let cors = CorsLayer::new()
        .allow_origin(cfg.cors_origin.parse::<axum::http::HeaderValue>().unwrap());

    let app = Router::new()
        .route("/health", get(health))
        .layer(cors);

    let addr = format!("0.0.0.0:{}", cfg.port);
    tracing::info!(env = %cfg.app_env, "API server listening on {addr}");

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
