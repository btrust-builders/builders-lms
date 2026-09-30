pub mod config;
pub mod db;
pub mod handlers;
pub mod middleware;
pub mod models;
pub mod routes;
pub mod seed;
pub mod services;

use jsonwebtoken::{DecodingKey, EncodingKey, Validation};
use sqlx::PgPool;
use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub config: Arc<config::Config>,
    pub encoding_key: EncodingKey,
    pub decoding_key: DecodingKey,
    pub jwt_validation: Validation,
    pub http_client: reqwest::Client,
    pub oauth_http_client: reqwest::Client,
}
