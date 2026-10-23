use api::config::{AppEnv, Config};
use api::middleware::request_log::{self, X_REQUEST_ID};
use api::AppState;
use axum::{
    extract::State,
    http::{header, Method, StatusCode},
    routing::get,
    Json, Router,
};
use jsonwebtoken::{DecodingKey, EncodingKey, Validation};
use serde::Serialize;
use std::sync::Arc;
use tower_http::cors::CorsLayer;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};

#[derive(Serialize)]
struct HealthResponse {
    status: String,
}

async fn health(State(state): State<AppState>) -> (StatusCode, Json<HealthResponse>) {
    match sqlx::query("SELECT 1").execute(&state.db).await {
        Ok(_) => (
            StatusCode::OK,
            Json(HealthResponse {
                status: "ok".to_string(),
            }),
        ),
        Err(err) => {
            tracing::warn!(error = %err, "Database health check failed");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(HealthResponse {
                    status: "error".to_string(),
                }),
            )
        }
    }
}

#[tokio::main]
async fn main() {
    let cfg = Config::from_env();

    let filter = EnvFilter::new(&cfg.rust_log);
    match &cfg.app_env {
        AppEnv::Local => {
            tracing_subscriber::fmt().with_env_filter(filter).init();
        }
        AppEnv::Staging | AppEnv::Production => {
            // Railway reads `message` and `level` only at the top level, and
            // makes every other top-level field filterable. tracing-subscriber's
            // JSON nests the event under "fields" and the span under "span";
            // `railway_json` lifts both — see middleware::request_log.
            let mut json = json_subscriber::JsonLayer::stdout();
            request_log::railway_json(&mut json);
            tracing_subscriber::registry()
                .with(filter)
                .with(json)
                .init();
        }
    };

    // The first point at which anything can be said out loud: `parse_env` runs
    // inside `Config::from_env`, before the subscriber exists. An unrecognised
    // value falls back to `Local`, which swaps the JSON log formatter for the
    // pretty one and opens `is_seedable()` — so it is worth a line in the log
    // rather than silence.
    if !AppEnv::is_recognised(&cfg.app_env_raw) {
        tracing::warn!(
            raw = %cfg.app_env_raw,
            parsed = %cfg.app_env,
            "APP_ENV is not a recognised value and was treated as local"
        );
    }

    let pool = api::db::create_pool(&cfg.database_url, cfg.db_max_connections).await;

    tracing::info!("Running database migrations...");
    sqlx::migrate!("./migrations")
        .run(&pool)
        .await
        .expect("Failed to run database migrations");
    tracing::info!("Migrations complete");

    // Dev and staging only, and a no-op once the users exist. Cannot fail the
    // boot — see the module docs. In the background, so the server listens
    // while it runs: a first seed against Railway's Postgres outlasted the 30s
    // health-check window, and being one transaction, each killed container
    // rolled it back and the next began again from nothing.
    tokio::spawn({
        let (pool, cfg) = (pool.clone(), cfg.clone());
        async move { api::seed::run(&pool, &cfg).await }
    });

    let encoding_key = EncodingKey::from_secret(cfg.jwt_secret.as_bytes());
    let decoding_key = DecodingKey::from_secret(cfg.jwt_secret.as_bytes());
    let jwt_validation = Validation::new(jsonwebtoken::Algorithm::HS256);

    let cors = CorsLayer::new()
        .allow_origin(cfg.cors_origin.parse::<header::HeaderValue>().unwrap())
        .allow_methods([
            Method::GET,
            Method::POST,
            Method::PUT,
            Method::DELETE,
            Method::PATCH,
        ])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE, X_REQUEST_ID])
        // Lets the frontend read the id back and quote it in a bug report.
        .expose_headers([X_REQUEST_ID]);

    let state = AppState {
        db: pool,
        encoding_key,
        decoding_key,
        jwt_validation,
        http_client: reqwest::Client::builder()
            .connect_timeout(std::time::Duration::from_secs(5))
            .timeout(std::time::Duration::from_secs(30))
            .build()
            .expect("Failed to build HTTP client"),
        config: Arc::new(cfg),
    };

    let addr = format!("0.0.0.0:{}", state.config.port);

    let api = Router::new()
        .merge(api::routes::auth::auth_routes())
        .merge(api::routes::catalogue::catalogue_routes())
        .merge(api::routes::admin_routes(state.clone()))
        .merge(api::routes::faculty_routes(state.clone()))
        .with_state(state.clone());
    // The health check is added AFTER the logging stack, so it sits outside
    // it: Railway polls it every few seconds, so it would flood the access log,
    // and `health()` already logs the one failure that matters. `.route`, not
    // `.merge`: a merge would replace the layered fallback, and unmatched
    // paths would lose their access line and request id.
    let app = request_log::layer(api, cors).route("/health", get(health).with_state(state.clone()));

    tracing::info!(env = %state.config.app_env, "API server listening on {addr}");

    let listener = tokio::net::TcpListener::bind(&addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
