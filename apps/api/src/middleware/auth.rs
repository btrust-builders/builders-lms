use axum::{
    extract::FromRequestParts,
    http::{header::AUTHORIZATION, request::Parts, StatusCode},
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::AppState;

#[derive(Debug, Serialize, Deserialize)]
pub struct Claims {
    pub sub: String,
    pub roles: Vec<String>,
    pub exp: usize,
    pub iat: usize,
}

pub fn create_token(
    user_id: &Uuid,
    roles: &[String],
    key: &EncodingKey,
    expiry: i64,
) -> Result<String, jsonwebtoken::errors::Error> {
    assert!(expiry > 0, "JWT expiry must be positive");
    let now = chrono::Utc::now().timestamp() as usize;
    let exp = now
        .checked_add(expiry as usize)
        .expect("JWT expiry overflow");
    let claims = Claims {
        sub: user_id.to_string(),
        roles: roles.to_vec(),
        exp,
        iat: now,
    };
    encode(&Header::default(), &claims, key)
}

pub fn validate_token(
    token: &str,
    key: &DecodingKey,
    validation: &Validation,
) -> Result<Claims, jsonwebtoken::errors::Error> {
    let token_data = decode::<Claims>(token, key, validation)?;
    Ok(token_data.claims)
}

#[derive(Debug, Clone)]
pub struct AuthUser {
    pub id: Uuid,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = StatusCode;

    fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> impl std::future::Future<Output = Result<Self, Self::Rejection>> + Send {
        let decoding_key = state.decoding_key.clone();
        let jwt_validation = state.jwt_validation.clone();

        let auth_header = parts
            .headers
            .get(AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_string());

        async move {
            let header = auth_header.ok_or(StatusCode::UNAUTHORIZED)?;

            let token = header
                .strip_prefix("Bearer ")
                .ok_or(StatusCode::UNAUTHORIZED)?;

            let claims = validate_token(token, &decoding_key, &jwt_validation)
                .map_err(|_| StatusCode::UNAUTHORIZED)?;

            let user_id = Uuid::parse_str(&claims.sub).map_err(|_| StatusCode::UNAUTHORIZED)?;

            Ok(AuthUser { id: user_id })
        }
    }
}
