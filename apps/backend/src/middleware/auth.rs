use axum::{
    extract::FromRequestParts,
    http::{header::AUTHORIZATION, request::Parts, StatusCode},
};
use jsonwebtoken::{decode, encode, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use crate::models::user::ROLE_ADMIN;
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

/// Bearer header to an authenticated user id — the half `AuthUser` and
/// `AdminUser` share.
///
/// Sync, returning a future, so the clones come out of `parts` before the
/// future exists and the future borrows nothing from it. That is the only
/// reason both extractors are written as `fn -> impl Future` rather than
/// `async fn`, and it is why this helper has the same shape.
///
/// One function rather than two copies because this is one security rule: a
/// `Bearer` casing fix, a cookie fallback or a clock-skew allowance applied to
/// one extractor and not the other would leave them answering differently for
/// the same header, and nothing in the type system would notice.
fn authenticated_id(
    parts: &Parts,
    state: &AppState,
) -> impl std::future::Future<Output = Result<Uuid, StatusCode>> + Send {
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

        Uuid::parse_str(&claims.sub).map_err(|_| StatusCode::UNAUTHORIZED)
    }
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
        let authenticate = authenticated_id(parts, state);

        async move {
            Ok(AuthUser {
                id: authenticate.await?,
            })
        }
    }
}

/// As `AuthUser`, plus the admin role.
///
/// Roles are read from the DATABASE, not from `claims.roles`, even though the
/// JWT carries them and a lookup would be free to skip. The JWT is the
/// authentication; `users.roles` is the authorization.
///
/// Measured, not theoretical: the first real session this gate saw was a user
/// holding `{student,admin}` in the database whose token predated the grant.
/// `/auth/me` reads roles from the database, so the frontend's `requireAdmin`
/// let them onto /admin/pathways — and a JWT-based check here refused the
/// fetch, giving an admin a broken page with no way to tell why. Granting a
/// role by SQL and having it not work until the user happens to log out is a
/// bad enough trap on its own; having the two gates disagree about the same
/// request is worse.
///
/// The cost is one primary-key lookup per admin request, which is what
/// `/auth/me` already pays on every admin page render. In exchange a revoked
/// role takes effect immediately rather than after `JWT_EXPIRY` (seven days).
///
/// This is the shape for two endpoints, not the end state. An extractor beats
/// a route-group layer here because the gate is in the handler's signature and
/// cannot be forgotten, where a layer protects only what someone remembered to
/// nest — the fail-open shape `proxy.ts`'s route list already taught us. At
/// twenty endpoints invert it: `nest("/admin", ...)` with a `from_fn` that
/// does the lookup once and puts the result in request extensions, and keep a
/// cheap extractor that reads it back. Copy that reasoning, not this sentence.
/// The trigger is `AdminUser` appearing in a third handler module.
#[derive(Debug, Clone)]
pub struct AdminUser {
    pub id: Uuid,
}

impl FromRequestParts<AppState> for AdminUser {
    type Rejection = StatusCode;

    fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> impl std::future::Future<Output = Result<Self, Self::Rejection>> + Send {
        let authenticate = authenticated_id(parts, state);
        let db = state.db.clone();

        async move {
            let user_id = authenticate.await?;

            let roles: Vec<String> =
                sqlx::query_scalar!("SELECT roles FROM users WHERE id = $1", user_id)
                    .fetch_optional(&db)
                    .await
                    .map_err(|_| StatusCode::INTERNAL_SERVER_ERROR)?
                    // No row for a valid token means the account was deleted. That is
                    // a dead credential, so 401 — unlike the role check below.
                    .ok_or(StatusCode::UNAUTHORIZED)?;

            // 403, not 401. The caller proved who they are and it was not
            // enough; 401 would say "your credentials are missing or stale",
            // which is a lie and would invite the frontend to bin a perfectly
            // good session.
            if !roles.iter().any(|role| role == ROLE_ADMIN) {
                tracing::warn!(user_id = %user_id, "admin route refused: caller is not an admin");
                return Err(StatusCode::FORBIDDEN);
            }

            Ok(AdminUser { id: user_id })
        }
    }
}
